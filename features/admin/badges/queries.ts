import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/models/database.types';
import { createClient } from '@/lib/supabase/server';
import type { AdminBadgeDto, Badge } from './types';
import { BADGE_IMAGES_BUCKET, isBadgeImagePath } from './validation';

function toAdminBadge(badge: Badge, supabase: SupabaseClient<Database>): AdminBadgeDto {
    const imageUrl = badge.image_path && isBadgeImagePath(badge.image_path, badge.id)
        ? supabase.storage.from(BADGE_IMAGES_BUCKET).getPublicUrl(badge.image_path).data.publicUrl
        : null;

    return {
        id: badge.id,
        title: badge.title,
        issuer: badge.issuer,
        label: badge.label,
        imageUrl,
        verifyUrl: badge.verify_url && URL.canParse(badge.verify_url) ? badge.verify_url : null,
        isPublished: badge.is_published,
        displayOrder: badge.display_order,
        createdAt: badge.created_at,
        updatedAt: badge.updated_at,
    };
}

export async function getAdminBadges(): Promise<AdminBadgeDto[]> {
    const supabase = await createClient();
    const { data, error } = await supabase
        .from('badges')
        .select('*')
        .order('display_order', { ascending: true });

    if (error) {
        console.error('[badges/admin] Badge query failed.', {
            code: error.code ?? 'unknown',
        });
        throw new Error('Admin badges are unavailable.');
    }

    return data.map((badge) => toAdminBadge(badge, supabase));
}
