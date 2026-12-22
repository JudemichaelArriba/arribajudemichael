import { act, render, screen, within } from '@testing-library/react';

import Projects from '../Projects';
import type { PublicBadgeDto } from '@/features/admin/badges/types';
import type { PublicCertificateDto } from '@/features/admin/certificates/types';
import type { PublicProjectDto } from '@/features/admin/projects/types';
import { badgeSummary, certificateSummary, sideOf } from '../showcase';

// Motion and PDF rendering are out of scope here; only structure and behaviour are tested.
jest.mock('@gsap/react', () => ({ useGSAP: jest.fn() }));
jest.mock('@/components/ui/CertificatePdfPreview/CertificatePdfPreview', () => ({
  __esModule: true,
  default: ({ label, eager }: { label: string; eager?: boolean }) => <div role="img" aria-label={label} data-eager={String(!!eager)} />,
}));
jest.mock('next/image', () => ({
  __esModule: true,
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

const PROJECTS: PublicProjectDto[] = [
  { id: 'p1', title: 'Admission System', category: 'Admission System', description: 'Admissions.', imageUrl: 'https://cdn.example/p1.png', imageAlt: 'Admission screenshot', githubUrl: 'https://github.com/example/admission', tags: ['Angular', 'Laravel', 'MySQL'] },
  { id: 'p2', title: 'Lodgify', category: 'Hotel Booking System', description: 'Bookings.', imageUrl: null, imageAlt: null, githubUrl: null, tags: [] },
  { id: 'p3', title: 'Clinic Queue', category: 'Queue System', description: 'Queues.', imageUrl: 'https://cdn.example/p3.png', imageAlt: 'Clinic screenshot', githubUrl: 'https://github.com/example/clinic', tags: ['React'] },
];
const CERTIFICATES: PublicCertificateDto[] = [
  { id: 'c1', title: 'Python Essentials 1', issuer: 'Cisco Networking Academy', pdfUrl: 'https://cdn.example/c1.pdf', updatedAt: '2026-10-01T00:00:00Z' },
  { id: 'c2', title: 'Programmer of the Year', issuer: 'Aces Tagum College, Inc.', pdfUrl: 'https://cdn.example/c2.pdf', updatedAt: '2026-10-01T00:00:00Z' },
];
const BADGES: PublicBadgeDto[] = [
  { id: 'b1', title: 'Cloud Quest', issuer: 'Amazon Web Services', label: 'Training badge', imageUrl: 'https://cdn.example/b1.png', verifyUrl: 'https://www.credly.com/badges/b1' },
  { id: 'b2', title: 'Git Basics', issuer: 'GitHub', label: null, imageUrl: 'https://cdn.example/b2.png', verifyUrl: 'https://www.credly.com/badges/b2' },
];

function expectNewTab(link: HTMLElement) {
  expect(link).toHaveAttribute('target', '_blank');
  expect(link).toHaveAttribute('rel', 'noopener noreferrer');
}

const projectList = () => screen.getByRole('list', { name: 'Projects' });
const projectItem = (title: string) => within(projectList()).getByRole('heading', { name: title }).closest('li') as HTMLElement;

describe('Project screens', () => {
  it('labels the section with its heading and lists every project with its readout', () => {
    render(<Projects projects={PROJECTS} certificates={CERTIFICATES} />);

    expect(screen.getByRole('region', { name: 'Projects' })).toHaveAttribute('id', 'projects');
    const items = within(projectList()).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(within(items[0]).getByRole('heading', { level: 3, name: 'Admission System' })).toBeInTheDocument();
    expect(within(items[0]).getByText('Admissions.')).toBeVisible();
    expect(within(items[0]).getByText('Angular · Laravel · MySQL')).toBeInTheDocument();
    expect(within(items[0]).getByText('Project 01')).toBeInTheDocument();
  });

  it('keeps the decorative windows out of the accessibility tree and numbers them against the total', () => {
    render(<Projects projects={PROJECTS} certificates={CERTIFICATES} />);

    const windows = document.querySelectorAll('[data-screen-window]');
    expect(windows).toHaveLength(3);
    windows.forEach((screenWindow) => expect(screenWindow).toHaveAttribute('aria-hidden', 'true'));
    expect(within(windows[2] as HTMLElement).getByText('03 / 03')).toBeInTheDocument();
    // The screenshot repeats the readout, so it carries no alternative text of its own.
    expect(windows[0].querySelector('img')).toHaveAttribute('alt', '');
  });

  it('alternates the windows between the left and the right', () => {
    render(<Projects projects={PROJECTS} certificates={CERTIFICATES} />);

    const sides = within(projectList()).getAllByRole('listitem').map((item) => item.getAttribute('data-screen'));
    expect(sides).toEqual(['left', 'right', 'left']);
    expect([0, 1, 2, 3].map(sideOf)).toEqual(['left', 'right', 'left', 'right']);
  });

  it('opens repositories in a new tab and shows no dead link for a project without one', () => {
    render(<Projects projects={PROJECTS} certificates={CERTIFICATES} />);

    const repo = screen.getByRole('link', { name: /admission system repository/i });
    expect(repo).toHaveAttribute('href', 'https://github.com/example/admission');
    expectNewTab(repo);
    expect(within(projectItem('Lodgify')).queryByRole('link')).not.toBeInTheDocument();
    // An empty stack is left out instead of showing an empty label.
    expect(within(projectItem('Lodgify')).queryByText('Stack')).not.toBeInTheDocument();
  });

  it('shows explicit empty and unavailable states instead of the screens', () => {
    const { rerender } = render(<Projects projects={[]} certificates={CERTIFICATES} />);
    expect(screen.getByText('Projects are being prepared.')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Projects' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Projects' })).toBeInTheDocument();

    rerender(<Projects projects={PROJECTS} certificates={CERTIFICATES} projectsUnavailable />);
    expect(screen.getByText('Projects are temporarily unavailable.')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Projects' })).not.toBeInTheDocument();
  });
});

describe('Certificate register', () => {
  const register = () => screen.getByRole('list', { name: 'Certificates' });

  it('states how many certificates there are and from how many issuers', () => {
    render(<Projects projects={PROJECTS} certificates={CERTIFICATES} />);

    expect(screen.getByRole('heading', { level: 3, name: '2 certificates from 2 issuers.' })).toBeInTheDocument();
  });

  it('makes each whole cell one link to its PDF, named by what it shows', () => {
    render(<Projects projects={PROJECTS} certificates={CERTIFICATES} />);

    const links = within(register()).getAllByRole('link');
    expect(links).toHaveLength(2);
    const pdf = within(register()).getByRole('link', { name: /python essentials 1/i });
    expect(pdf).toHaveAttribute('href', 'https://cdn.example/c1.pdf');
    expectNewTab(pdf);
    expect(pdf).toHaveAccessibleName('Cisco Networking Academy Python Essentials 1 Open PDF (opens in a new tab)');
    expect(within(pdf).getByRole('heading', { level: 4, name: 'Python Essentials 1' })).toBeInTheDocument();
    // Page 1 repeats the title, so it is hidden from assistive technology.
    expect(within(pdf).queryByRole('img')).not.toBeInTheDocument();
  });

  it('starts loading every page once the grid nears the screen, even while cells are clipped shut', () => {
    const observers: { callback: IntersectionObserverCallback; options?: IntersectionObserverInit; target?: Element }[] = [];
    const original = global.IntersectionObserver;
    global.IntersectionObserver = class {
      readonly root = null;
      readonly rootMargin = '';
      readonly thresholds = [0];
      private record: (typeof observers)[number];
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        this.record = { callback, options };
        observers.push(this.record);
      }
      observe(target: Element) { this.record.target = target; }
      disconnect() {}
      unobserve() {}
      takeRecords(): IntersectionObserverEntry[] { return []; }
    } as unknown as typeof IntersectionObserver;

    try {
      render(<Projects projects={PROJECTS} certificates={CERTIFICATES} />);
      const pages = () => Array.from(document.querySelectorAll('[data-register-grid] [data-eager]'));
      expect(pages().map((page) => page.getAttribute('data-eager'))).toEqual(['false', 'false']);

      const gridObserver = observers.find(({ target }) => target === register());
      expect(gridObserver?.options?.rootMargin).toBe('100% 0px');
      act(() => gridObserver?.callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
      expect(pages().map((page) => page.getAttribute('data-eager'))).toEqual(['true', 'true']);
    } finally {
      global.IntersectionObserver = original;
    }
  });

  it('shows explicit empty and unavailable states while the projects stay visible', () => {
    const { rerender } = render(<Projects projects={PROJECTS} certificates={[]} />);
    expect(screen.getByText('Certificates are being prepared.')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Certificates' })).not.toBeInTheDocument();

    rerender(<Projects projects={PROJECTS} certificates={CERTIFICATES} certificatesUnavailable />);
    expect(screen.getByText('Certificates are temporarily unavailable.')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Certificates' })).not.toBeInTheDocument();
    expect(within(projectList()).getAllByRole('listitem')).toHaveLength(3);
  });
});

describe('Badge line', () => {
  const badgeList = () => screen.getByRole('list', { name: 'Badges' });

  it('is left out entirely while there are no badges', () => {
    render(<Projects projects={PROJECTS} certificates={CERTIFICATES} />);

    expect(screen.queryByText('Badges')).not.toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Certificates' })).toBeInTheDocument();
  });

  it('makes each badge one link to its public record, named by what it shows', () => {
    render(<Projects projects={PROJECTS} certificates={CERTIFICATES} badges={BADGES} />);

    expect(screen.getByRole('heading', { level: 3, name: '2 badges, verifiable online.' })).toBeInTheDocument();
    const [labelled, plain] = within(badgeList()).getAllByRole('link');
    expect(labelled).toHaveAttribute('href', 'https://www.credly.com/badges/b1');
    expectNewTab(labelled);
    expect(labelled).toHaveAccessibleName('Amazon Web Services · Training badge Cloud Quest Verify badge (opens in a new tab)');
    expect(plain).toHaveAccessibleName('GitHub Git Basics Verify badge (opens in a new tab)');
  });

  describe('when measured', () => {
    const originalObserver = global.ResizeObserver;
    let restore: (() => void)[] = [];

    /** jsdom has no layout: every badge is `itemWidth` wide on a screen `screenWidth` wide. */
    function layout(itemWidth: number, screenWidth: number) {
      global.ResizeObserver = class {
        constructor(private callback: () => void) {}
        observe() { this.callback(); }
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
      const width = jest.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(screenWidth);
      const box = jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
        return { width: itemWidth * (this.tagName === 'UL' ? this.children.length : 1) } as DOMRect;
      });
      restore = [() => width.mockRestore(), () => box.mockRestore()];
    }

    afterEach(() => {
      restore.forEach((run) => run());
      global.ResizeObserver = originalObserver;
    });

    it('stands still while a badge would meet its own copy on screen', () => {
      layout(600, 1000);
      render(<Projects projects={[]} badges={BADGES} />);

      expect(document.querySelector('[data-badges-line]')).not.toHaveAttribute('data-moving');
      expect(document.querySelectorAll('[data-badges-track] > ul')).toHaveLength(1);
    });

    it('travels once the badges fill the screen, with a copy nobody hears or tabs to', () => {
      layout(600, 390);
      render(<Projects projects={[]} badges={BADGES} />);

      expect(document.querySelector('[data-badges-line]')).toHaveAttribute('data-moving');
      const copy = document.querySelector('[data-badges-track] > ul[aria-hidden="true"]') as HTMLElement;
      const links = Array.from(copy.querySelectorAll('a'));
      expect(links.map((link) => link.getAttribute('href'))).toEqual(BADGES.map(({ verifyUrl }) => verifyUrl));
      links.forEach((link) => expect(link).toHaveAttribute('tabindex', '-1'));
      // Screen readers still meet each badge once.
      expect(within(badgeList()).getAllByRole('link')).toHaveLength(2);
      expect(screen.getAllByRole('link', { name: /verify badge/i })).toHaveLength(2);
    });
  });
});

describe('badgeSummary', () => {
  it('uses the singular for one', () => {
    expect(badgeSummary(1)).toBe('1 badge, verifiable online.');
    expect(badgeSummary(6)).toBe('6 badges, verifiable online.');
  });
});

describe('certificateSummary', () => {
  it('uses singular nouns for one', () => {
    expect(certificateSummary([{ issuer: 'Cisco Networking Academy' }])).toBe('1 certificate from 1 issuer.');
  });

  it('counts an issuer once however it is spaced or capitalised', () => {
    expect(certificateSummary([
      { issuer: 'Aces Tagum College, Inc.' },
      { issuer: '  aces  tagum college, inc. ' },
      { issuer: 'Cisco Networking Academy' },
    ])).toBe('3 certificates from 2 issuers.');
  });
});
