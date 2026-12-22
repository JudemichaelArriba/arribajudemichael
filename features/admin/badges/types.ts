import type { Database } from '@/lib/models/database.types';

export type Badge = Database['public']['Tables']['badges']['Row'];
export type BadgeInsert = Database['public']['Tables']['badges']['Insert'];
export type BadgeUpdate = Database['public']['Tables']['badges']['Update'];

/** What visitors may see. Published badges always have a picture and a verify link. */
export interface PublicBadgeDto {
    id: string;
    title: string;
    issuer: string;
    label: string | null;
    imageUrl: string;
    verifyUrl: string;
}

export interface AdminBadgeDto {
    id: string;
    title: string;
    issuer: string;
    label: string | null;
    imageUrl: string | null;
    verifyUrl: string | null;
    isPublished: boolean;
    displayOrder: number;
    createdAt: string;
    updatedAt: string;
}

export type BadgeField =
    | 'title'
    | 'issuer'
    | 'label'
    | 'image'
    | 'verifyUrl'
    | 'isPublished';

export type BadgeFieldErrors = Partial<Record<BadgeField, string>>;

export interface BadgeActionState {
    status: 'idle' | 'error' | 'success';
    message: string;
    attempt: number;
    fieldErrors: BadgeFieldErrors;
}
