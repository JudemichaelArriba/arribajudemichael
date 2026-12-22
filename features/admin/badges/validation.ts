import {
    IMAGE_SIGNATURE_BYTES,
    getImageExtension,
    hasMatchingImageSignature,
    type ImageExtension,
    type ImageMimeType,
} from '@/lib/security/imageSignature';
import type { BadgeFieldErrors } from './types';

// These limits mirror the checks in supabase/migrations/20261222020000_create_badges.sql.
export const BADGE_IMAGES_BUCKET = 'badge-images';
export const BADGE_TEXT_MAX_LENGTH = 200;
export const BADGE_LABEL_MAX_LENGTH = 60;
export const BADGE_VERIFY_URL_MAX_LENGTH = 2048;
export const MAX_BADGE_IMAGE_BYTES = 2 * 1024 * 1024;
export const BADGE_IMAGE_REQUIREMENTS = `PNG or WebP up to ${MAX_BADGE_IMAGE_BYTES / (1024 * 1024)} MiB`;

/** Both keep the badge's transparency. SVG is left out on purpose: it can carry scripts. */
export const BADGE_IMAGE_MIME_TYPES = ['image/png', 'image/webp'] as const satisfies readonly ImageMimeType[];

type BadgeImageMimeType = (typeof BADGE_IMAGE_MIME_TYPES)[number];

const UUID_SOURCE = '[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const UUID_PATTERN = new RegExp(`^${UUID_SOURCE}$`, 'i');
const IMAGE_FILE_PATTERN = new RegExp(`^${UUID_SOURCE}\\.(?:png|webp)$`, 'i');

export interface ValidatedBadgeInput {
    title: string;
    issuer: string;
    label: string | null;
    verifyUrl: string | null;
    isPublished: boolean;
    image: File | null;
    imageExtension: ImageExtension | null;
}

export type BadgeValidationResult =
    | { success: true; data: ValidatedBadgeInput }
    | { success: false; fieldErrors: BadgeFieldErrors };

interface BadgeValidationOptions {
    hasExistingImage?: boolean;
}

function readText(formData: FormData, name: string): string {
    const value = formData.get(name);
    return typeof value === 'string' ? value.trim() : '';
}

function validateRequiredText(
    errors: BadgeFieldErrors,
    field: 'title' | 'issuer',
    value: string,
    label: string,
) {
    if (!value) {
        errors[field] = `${label} is required.`;
    } else if (value.length > BADGE_TEXT_MAX_LENGTH) {
        errors[field] = `${label} must be ${BADGE_TEXT_MAX_LENGTH} characters or fewer.`;
    }
}

/** Issuers host badges on many sites, so any public HTTPS address is allowed. */
function normalizeVerifyUrl(value: string, errors: BadgeFieldErrors): string | null {
    if (!value) return null;

    try {
        const url = new URL(value);
        const normalized = url.toString();

        if (
            url.protocol !== 'https:' ||
            url.username ||
            url.password ||
            url.port ||
            !url.hostname.includes('.') ||
            normalized.length > BADGE_VERIFY_URL_MAX_LENGTH
        ) {
            throw new Error('Invalid verify URL');
        }

        return normalized;
    } catch {
        errors.verifyUrl = 'Enter a valid HTTPS link to the public badge page.';
        return null;
    }
}

export function isBadgeId(value: string): boolean {
    return UUID_PATTERN.test(value);
}

/** Only files this app stored for this badge may ever be shown or removed. */
export function isBadgeImagePath(path: string, badgeId: string): boolean {
    const [folder, file, ...rest] = path.split('/');
    return isBadgeId(badgeId)
        && folder === badgeId
        && rest.length === 0
        && IMAGE_FILE_PATTERN.test(file ?? '');
}

/** Checks the type and size only; `validateBadgeFormData` also reads the file's first bytes. */
export function getBadgeImageError(image: File): string | null {
    if (!BADGE_IMAGE_MIME_TYPES.includes(image.type as BadgeImageMimeType)) {
        return 'Choose a PNG or WebP image.';
    }
    if (image.size > MAX_BADGE_IMAGE_BYTES) {
        return `Choose a ${BADGE_IMAGE_REQUIREMENTS}.`;
    }
    return null;
}

export async function validateBadgeFormData(
    formData: FormData,
    options: BadgeValidationOptions = {},
): Promise<BadgeValidationResult> {
    const fieldErrors: BadgeFieldErrors = {};
    const title = readText(formData, 'title');
    const issuer = readText(formData, 'issuer');
    const label = readText(formData, 'label');
    const isPublished = formData.get('isPublished') === 'true';
    const imageValue = formData.get('image');
    const image = imageValue instanceof File && imageValue.size > 0 ? imageValue : null;
    let imageExtension: ImageExtension | null = null;

    validateRequiredText(fieldErrors, 'title', title, 'Title');
    validateRequiredText(fieldErrors, 'issuer', issuer, 'Issuer');

    if (label.length > BADGE_LABEL_MAX_LENGTH) {
        fieldErrors.label = `Badge type must be ${BADGE_LABEL_MAX_LENGTH} characters or fewer.`;
    }

    if (image) {
        const imageError = getBadgeImageError(image);
        if (imageError) {
            fieldErrors.image = imageError;
        } else {
            const mimeType = image.type as BadgeImageMimeType;
            try {
                const header = new Uint8Array(await image.slice(0, IMAGE_SIGNATURE_BYTES).arrayBuffer());
                if (hasMatchingImageSignature(header, mimeType)) {
                    imageExtension = getImageExtension(mimeType);
                } else {
                    fieldErrors.image = 'The selected file does not match its image type.';
                }
            } catch {
                fieldErrors.image = 'The selected image could not be inspected.';
            }
        }
    } else if (isPublished && !options.hasExistingImage) {
        fieldErrors.image = 'A badge image is required before publishing.';
    }

    const verifyUrlValue = readText(formData, 'verifyUrl');
    const verifyUrl = normalizeVerifyUrl(verifyUrlValue, fieldErrors);
    if (isPublished && !verifyUrlValue) {
        fieldErrors.verifyUrl = 'A verify link is required before publishing.';
    }

    if (Object.keys(fieldErrors).length > 0) {
        return { success: false, fieldErrors };
    }

    return {
        success: true,
        data: {
            title,
            issuer,
            label: label || null,
            verifyUrl,
            isPublished,
            image,
            imageExtension,
        },
    };
}
