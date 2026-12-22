import { render, screen } from '@testing-library/react';

import { getPublishedBadges } from '@/features/admin/badges/queries';
import { getPublishedCertificates } from '@/features/admin/certificates/queries';
import { getPublishedProjects } from '@/features/admin/projects/queries';
import ProjectsSection from '../ProjectsSection';

jest.mock('@gsap/react', () => ({ useGSAP: jest.fn() }));
jest.mock('@/components/ui/CertificatePdfPreview/CertificatePdfPreview', () => ({ __esModule: true, default: () => null }));
jest.mock('@/features/admin/badges/queries', () => ({ getPublishedBadges: jest.fn() }));
jest.mock('@/features/admin/certificates/queries', () => ({ getPublishedCertificates: jest.fn() }));
jest.mock('@/features/admin/projects/queries', () => ({ getPublishedProjects: jest.fn() }));

it('keeps the projects and certificates when only the badges cannot be loaded', async () => {
  jest.mocked(getPublishedProjects).mockResolvedValue([
    { id: 'p1', title: 'Lodgify', category: 'Booking', description: 'Bookings.', imageUrl: null, imageAlt: null, githubUrl: null, tags: [] },
  ]);
  jest.mocked(getPublishedCertificates).mockResolvedValue([
    { id: 'c1', title: 'Python Essentials 1', issuer: 'Cisco', pdfUrl: 'https://cdn.example/c1.pdf', updatedAt: '2026-10-01T00:00:00Z' },
  ]);
  jest.mocked(getPublishedBadges).mockRejectedValue(new Error('Published badges are unavailable.'));

  render(await ProjectsSection());

  expect(screen.getByRole('list', { name: 'Projects' })).toBeInTheDocument();
  expect(screen.getByRole('list', { name: 'Certificates' })).toBeInTheDocument();
  expect(screen.queryByText('Badges')).not.toBeInTheDocument();
});
