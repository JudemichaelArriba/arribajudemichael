import Badges from '@/components/admin/badges/Badges';
import { getAdminBadges } from '@/features/admin/badges/queries';
import type { AdminBadgeDto } from '@/features/admin/badges/types';
import { requireUser } from '@/lib/auth/requireUser';

export default async function BadgesPage() {
    await requireUser();
    let badges: AdminBadgeDto[] = [];
    let unavailable = false;

    try {
        badges = await getAdminBadges();
    } catch {
        unavailable = true;
    }

    return <Badges badges={badges} unavailable={unavailable} />;
}
