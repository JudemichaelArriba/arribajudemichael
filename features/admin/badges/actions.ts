'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath, updateTag } from 'next/cache';

import { requireUser } from '@/lib/auth/requireUser';
import type { ImageExtension } from '@/lib/security/imageSignature';
import { createClient } from '@/lib/supabase/server';
import { BADGES_CACHE_TAG } from './queries';
import type {
    BadgeActionState,
    BadgeFieldErrors,
    BadgeInsert,
    BadgeUpdate,
} from './types';
import {
    BADGE_IMAGES_BUCKET,
    isBadgeId,
    isBadgeImagePath,
    validateBadgeFormData,
} from './validation';

type BadgeSupabaseClient = Awaited<ReturnType<typeof createClient>>;

const NOT_FOUND_MESSAGE = 'This badge could not be found. Refresh and try again.';

function nextState(
    previousState: BadgeActionState,
    status: BadgeActionState['status'],
    message: string,
    fieldErrors: BadgeFieldErrors = {},
): BadgeActionState {
    return {
        status,
        message,
        fieldErrors,
        attempt: previousState.attempt + 1,
    };
}

function getErrorCode(error: unknown): string {
    if (typeof error !== 'object' || error === null || !('code' in error)) return 'unknown';
    const code = (error as { code?: unknown }).code;
    return typeof code === 'string' ? code : 'unknown';
}

function logMutationFailure(
    operation: 'create' | 'update' | 'delete' | 'upload' | 'cleanup',
    error: unknown,
) {
    console.error(`[badges/${operation}] Operation failed.`, {
        code: getErrorCode(error),
    });
}

function revalidateBadges() {
    updateTag(BADGES_CACHE_TAG);
    revalidatePath('/');
    revalidatePath('/dashboard/badges');
}

async function removeBadgeImage(
    supabase: BadgeSupabaseClient,
    badgeId: string,
    imagePath: string | null,
) {
    if (!imagePath || !isBadgeImagePath(imagePath, badgeId)) return;
    const { error } = await supabase.storage.from(BADGE_IMAGES_BUCKET).remove([imagePath]);
    if (error) logMutationFailure('cleanup', error);
}

/** Every upload gets a new path, so a replaced image is never served from a cache. */
async function uploadBadgeImage(
    supabase: BadgeSupabaseClient,
    badgeId: string,
    image: File,
    extension: ImageExtension,
): Promise<string | null> {
    const imagePath = `${badgeId}/${randomUUID()}.${extension}`;
    const { error } = await supabase.storage
        .from(BADGE_IMAGES_BUCKET)
        .upload(imagePath, image, {
            cacheControl: '3600',
            contentType: image.type,
            upsert: false,
        });

    if (error) {
        logMutationFailure('upload', error);
        return null;
    }
    return imagePath;
}

function uploadFailureState(previousState: BadgeActionState): BadgeActionState {
    return nextState(
        previousState,
        'error',
        'Unable to upload the badge image right now. Please try again.',
        { image: 'The image could not be uploaded.' },
    );
}

export async function createBadge(
    previousState: BadgeActionState,
    formData: FormData,
): Promise<BadgeActionState> {
    await requireUser();
    const validation = await validateBadgeFormData(formData);

    if (!validation.success) {
        return nextState(previousState, 'error', 'Review the highlighted fields.', validation.fieldErrors);
    }

    const { image, imageExtension } = validation.data;
    const supabase = await createClient();
    const badgeId = randomUUID();
    let imagePath: string | null = null;

    if (image && imageExtension) {
        imagePath = await uploadBadgeImage(supabase, badgeId, image, imageExtension);
        if (!imagePath) return uploadFailureState(previousState);
    }

    const insert: BadgeInsert = {
        id: badgeId,
        title: validation.data.title,
        issuer: validation.data.issuer,
        label: validation.data.label,
        image_path: imagePath,
        verify_url: validation.data.verifyUrl,
        is_published: validation.data.isPublished,
    };

    const { error } = await supabase.from('badges').insert(insert);
    if (error) {
        await removeBadgeImage(supabase, badgeId, imagePath);
        logMutationFailure('create', error);
        return nextState(
            previousState,
            'error',
            'Unable to create the badge right now. Please try again.',
        );
    }

    revalidateBadges();
    return nextState(previousState, 'success', 'Badge created successfully.');
}

export async function updateBadge(
    badgeId: string,
    previousState: BadgeActionState,
    formData: FormData,
): Promise<BadgeActionState> {
    await requireUser();

    if (!isBadgeId(badgeId)) {
        return nextState(previousState, 'error', 'Unable to identify this badge.');
    }

    const supabase = await createClient();
    const { data: existingBadge, error: readError } = await supabase
        .from('badges')
        .select('id,image_path')
        .eq('id', badgeId)
        .maybeSingle();

    if (readError || !existingBadge) {
        if (readError) logMutationFailure('update', readError);
        return nextState(previousState, 'error', NOT_FOUND_MESSAGE);
    }

    const validation = await validateBadgeFormData(formData, {
        hasExistingImage: Boolean(existingBadge.image_path),
    });

    if (!validation.success) {
        return nextState(previousState, 'error', 'Review the highlighted fields.', validation.fieldErrors);
    }

    const { image, imageExtension } = validation.data;
    let uploadedImagePath: string | null = null;

    if (image && imageExtension) {
        uploadedImagePath = await uploadBadgeImage(supabase, badgeId, image, imageExtension);
        if (!uploadedImagePath) return uploadFailureState(previousState);
    }

    const update: BadgeUpdate = {
        title: validation.data.title,
        issuer: validation.data.issuer,
        label: validation.data.label,
        image_path: uploadedImagePath ?? existingBadge.image_path,
        verify_url: validation.data.verifyUrl,
        is_published: validation.data.isPublished,
    };

    const { data: updatedBadge, error } = await supabase
        .from('badges')
        .update(update)
        .eq('id', badgeId)
        .select('id')
        .maybeSingle();

    if (error || !updatedBadge) {
        await removeBadgeImage(supabase, badgeId, uploadedImagePath);
        logMutationFailure('update', error ?? { code: 'no_row_updated' });
        return nextState(
            previousState,
            'error',
            error ? 'Unable to update the badge right now. Please try again.' : NOT_FOUND_MESSAGE,
        );
    }

    if (uploadedImagePath) {
        await removeBadgeImage(supabase, badgeId, existingBadge.image_path);
    }

    revalidateBadges();
    return nextState(previousState, 'success', 'Badge updated successfully.');
}

export async function deleteBadge(
    badgeId: string,
    previousState: BadgeActionState,
    _formData: FormData,
): Promise<BadgeActionState> {
    await requireUser();

    if (!isBadgeId(badgeId)) {
        return nextState(previousState, 'error', 'Unable to identify this badge.');
    }

    const supabase = await createClient();
    const { data: deletedBadge, error } = await supabase
        .from('badges')
        .delete()
        .eq('id', badgeId)
        .select('id,image_path')
        .maybeSingle();

    if (error || !deletedBadge) {
        logMutationFailure('delete', error ?? { code: 'no_row_deleted' });
        return nextState(
            previousState,
            'error',
            error ? 'Unable to delete the badge right now. Please try again.' : NOT_FOUND_MESSAGE,
        );
    }

    await removeBadgeImage(supabase, badgeId, deletedBadge.image_path);

    revalidateBadges();
    return nextState(previousState, 'success', 'Badge deleted successfully.');
}
