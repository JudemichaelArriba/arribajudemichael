import { getPublishedBadges } from '@/features/admin/badges/queries';
import { getPublishedCertificates } from '@/features/admin/certificates/queries';
import { getPublishedProjects } from '@/features/admin/projects/queries';
import Projects from './Projects';

export default async function ProjectsSection() {
    const [projectsResult, certificatesResult, badgesResult] = await Promise.allSettled([
        getPublishedProjects(),
        getPublishedCertificates(),
        getPublishedBadges(),
    ]);
    const projects = projectsResult.status === 'fulfilled' ? projectsResult.value : [];
    const certificates = certificatesResult.status === 'fulfilled'
        ? certificatesResult.value
        : [];
    // Badges are an extra: when they cannot be loaded, the section simply goes without them.
    const badges = badgesResult.status === 'fulfilled' ? badgesResult.value : [];

    return (
        <Projects
            projects={projects}
            certificates={certificates}
            badges={badges}
            projectsUnavailable={projectsResult.status === 'rejected'}
            certificatesUnavailable={certificatesResult.status === 'rejected'}
        />
    );
}
