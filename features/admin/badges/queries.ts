import 'server-only';

import {
    createClient as createAnonymousClient,
    type SupabaseClient,
} from '@supabase/supabase-js';
import { unstable_cache } from 'next/cache';

import type { Database } from '@/lib/models/database.types';
import { getSupabasePublicConfig } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';
import type { AdminBadgeDto, Badge, PublicBadgeDto } from './types';
import { BADGE_IMAGES_BUCKET, isBadgeImagePath, parseBadgeVerifyUrl } from './validation';

export const BADGES_CACHE_TAG = 'badges';

type PublicBadgeRow = Pick<Badge, 'id' | 'title' | 'issuer' | 'label' | 'image_path' | 'verify_url'>;

function getBadgeImageUrl(
    supabase: SupabaseClient<Database>,
    badge: Pick<Badge, 'id' | 'image_path'>,
): string | null {
    if (!badge.image_path || !isBadgeImagePath(badge.image_path, badge.id)) return null;
    return supabase.storage.from(BADGE_IMAGES_BUCKET).getPublicUrl(badge.image_path).data.publicUrl;
}

/** Null when the badge has no valid picture or link: it could not be shown or verified. */
function toPublicBadge(badge: PublicBadgeRow, supabase: SupabaseClient<Database>): PublicBadgeDto | null {
    const imageUrl = getBadgeImageUrl(supabase, badge);
    const verifyUrl = badge.verify_url ? parseBadgeVerifyUrl(badge.verify_url) : null;

    if (!imageUrl || !verifyUrl) {
        console.error('[badges/public] Published badge cannot be shown.', {
            code: imageUrl ? 'invalid_verify_url' : 'invalid_image_path',
        });
        return null;
    }

    return {
        id: badge.id,
        title: badge.title,
        issuer: badge.issuer,
        label: badge.label,
        imageUrl,
        verifyUrl,
    };
}

function toAdminBadge(badge: Badge, supabase: SupabaseClient<Database>): AdminBadgeDto {
    return {
        id: badge.id,
        title: badge.title,
        issuer: badge.issuer,
        label: badge.label,
        imageUrl: getBadgeImageUrl(supabase, badge),
        verifyUrl: badge.verify_url && URL.canParse(badge.verify_url) ? badge.verify_url : null,
        isPublished: badge.is_published,
        displayOrder: badge.display_order,
        createdAt: badge.created_at,
        updatedAt: badge.updated_at,
    };
}

function logReadFailure(scope: 'public' | 'admin', error: { code?: string | null }) {
    console.error(`[badges/${scope}] Badge query failed.`, {
        code: error.code ?? 'unknown',
    });
}

const getCachedPublishedBadges = unstable_cache(
    async (): Promise<PublicBadgeDto[]> => {
        const { url, publishableKey } = getSupabasePublicConfig();
        const supabase = createAnonymousClient<Database>(url, publishableKey, {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
                detectSessionInUrl: false,
            },
        });

        const { data, error } = await supabase
            .from('badges')
            .select('id,title,issuer,label,image_path,verify_url')
            .eq('is_published', true)
            .order('display_order', { ascending: true });

        if (error) {
            logReadFailure('public', error);
            throw new Error('Published badges are unavailable.');
        }

        return data.flatMap((badge) => {
            const mapped = toPublicBadge(badge, supabase);
            return mapped ? [mapped] : [];
        });
    },
    ['published-badges'],
    { revalidate: 3600, tags: [BADGES_CACHE_TAG] },
);

export async function getPublishedBadges(): Promise<PublicBadgeDto[]> {
    return getCachedPublishedBadges();
}

export async function getAdminBadges(): Promise<AdminBadgeDto[]> {
    const supabase = await createClient();
    const { data, error } = await supabase
        .from('badges')
        .select('*')
        .order('display_order', { ascending: true });

    if (error) {
        logReadFailure('admin', error);
        throw new Error('Admin badges are unavailable.');
    }

    return data.map((badge) => toAdminBadge(badge, supabase));
}
