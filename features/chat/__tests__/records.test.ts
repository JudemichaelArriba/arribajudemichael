import { detectAnswerSections, formatPortfolioRecords, type PortfolioRecords } from '../records';

jest.mock('@/features/admin/projects/queries', () => ({ getPublishedProjects: jest.fn() }));
jest.mock('@/features/admin/experiences/queries', () => ({ getPublicExperiences: jest.fn() }));
jest.mock('@/features/admin/certificates/queries', () => ({ getPublishedCertificates: jest.fn() }));
jest.mock('@/features/admin/badges/queries', () => ({ getPublishedBadges: jest.fn() }));

const records: PortfolioRecords = {
  projects: {
    items: [
      {
        title: 'Admission System',
        category: 'Admission System',
        description: 'Admission website using Angular and Laravel.',
        tags: ['Angular', 'Laravel', 'MySQL'],
        githubUrl: 'https://github.com/JudemichaelArriba/admission-web',
      },
    ],
  },
  experiences: {
    items: [
      {
        title: 'Innovathon 2026 Grand Winner',
        subtitle: 'PARTICIPATED AND WON',
        dateLabel: 'September 2026',
        description: 'Our team pitched a concept and was named the winners.',
        status: 'complete',
      },
    ],
  },
  certificates: { items: [{ title: 'Python Essentials 1', issuer: 'Cisco Networking Academy' }] },
  badges: {
    items: [
      { title: 'AWS Cloud Quest: Cloud Practitioner', issuer: 'Amazon Web Services', type: 'Training Badge' },
      // Same course as the certificate, typed slightly differently.
      { title: 'Python  essentials 1', issuer: 'Cisco', type: null },
    ],
  },
};

describe('formatPortfolioRecords', () => {
  it('lists every record with exact titles and states that each list is complete', () => {
    const block = formatPortfolioRecords(records);

    expect(block).toContain('## Projects (complete list: 1)');
    expect(block).toContain('Title: Admission System');
    expect(block).toContain('Technologies: Angular, Laravel, MySQL');
    expect(block).toContain('## Experience (complete list: 1)');
    expect(block).toContain('Title: Innovathon 2026 Grand Winner');
    expect(block).toContain('Date: September 2026');
    expect(block).toContain('Title: Python Essentials 1 | Issuer: Cisco Networking Academy');
  });

  it('tells the model not to describe a section that failed to load, and says when one is empty', () => {
    const block = formatPortfolioRecords({ ...records, projects: { unavailable: true }, certificates: { items: [] } });

    expect(block).toMatch(/## Projects\nUnavailable right now\..*Do not list or describe any projects\./);
    expect(block).not.toContain('Admission System');
    expect(block).toContain('## Certificates\nNone published yet.');
  });

  it('lists badges with their type and links a badge to the certificate from the same course', () => {
    const lines = formatPortfolioRecords(records).split('\n');

    expect(lines).toContain('## Badges (complete list: 2)');
    expect(lines).toContain(
      '1. Title: AWS Cloud Quest: Cloud Practitioner | Issuer: Amazon Web Services | Type: Training Badge',
    );
    expect(lines).toContain(
      '2. Title: Python  essentials 1 | Issuer: Cisco | Type: not listed | Same course as his certificate from Cisco Networking Academy',
    );
  });

  it('claims no shared course when the certificates cannot be loaded, and survives missing badges', () => {
    expect(formatPortfolioRecords({ ...records, certificates: { unavailable: true } })).not.toContain('Same course');

    const block = formatPortfolioRecords({ ...records, badges: { unavailable: true } });
    expect(block).toMatch(/## Badges\nUnavailable right now\./);
    expect(block).toContain('Title: Python Essentials 1 | Issuer: Cisco Networking Academy');
  });
});

describe('detectAnswerSections', () => {
  it('only returns sections whose real records the answer names', () => {
    expect(
      detectAnswerSections('A standout is the Innovathon 2026 Grand Winner title.', records),
    ).toEqual(['experience']);
    expect(detectAnswerSections('He built the Admission System.', records)).toEqual(['projects']);
    expect(detectAnswerSections('He holds Python Essentials 1 from Cisco.', records)).toEqual(['projects']);
  });

  it('adds Tech Stack only when several real technologies are named', () => {
    expect(detectAnswerSections('He works with React.', records)).toEqual([]);
    expect(detectAnswerSections('He works with React, Laravel and PostgreSQL.', records)).toEqual(['techstack']);
  });

  it('adds Contact when the answer gives his contact details or points to the Contact section', () => {
    expect(
      detectAnswerSections(
        'GitHub: https://github.com/JudemichaelArriba\nEmail: arribajudemichael@gmail.com\nOr use the Contact form on this site.',
        records,
      ),
    ).toEqual(['contact']);
    expect(detectAnswerSections("That isn't listed; you can ask him through the Contact section.", records)).toEqual([
      'contact',
    ]);
  });

  it('does not add Contact for a project repository link', () => {
    expect(
      detectAnswerSections('He built the Admission System: https://github.com/JudemichaelArriba/admission-web', records),
    ).toEqual(['projects']);
  });

  it('ignores invented records', () => {
    expect(detectAnswerSections('He built Kasalo and a Rust portfolio.', records)).toEqual([]);
  });

  it('leads to Badges when a real badge is called a badge, or for the Badges section itself', () => {
    expect(
      detectAnswerSections('He has a training badge: AWS Cloud Quest: Cloud Practitioner.', records),
    ).toEqual(['badges']);
    expect(detectAnswerSections('Use the Verify badge link in the Badges section.', records)).toEqual(['badges']);
  });

  it('tells a badge from the certificate with the same title by the wording', () => {
    const only = { ...records, badges: { items: [{ title: 'Python Essentials 1', issuer: 'Cisco', type: null }] } };

    expect(detectAnswerSections('His badge is Python Essentials 1.', only)).toEqual(['badges']);
    expect(detectAnswerSections('He holds the Python Essentials 1 certificate.', only)).toEqual(['projects']);
    expect(detectAnswerSections('Python Essentials 1 earned him a certificate and a badge.', only)).toEqual([
      'projects',
      'badges',
    ]);
  });

  it('recognises titles typed with the special spaces, dashes and quotes that models use', () => {
    expect(detectAnswerSections('\u201cPython Essentials\u202f1\u201d, a certificate from Cisco.', records)).toEqual([
      'projects',
    ]);
    const dashed = { ...records, certificates: { items: [{ title: 'IT Pitching — IT Olympiad', issuer: 'PSITE' }] } };
    expect(detectAnswerSections('The IT Pitching \u2011 IT\u00a0Olympiad certificate.', dashed)).toEqual(['projects']);
  });

  it('offers no Badges button for an invented badge or when there is no badge to show', () => {
    expect(detectAnswerSections('He has a Google Cloud badge.', records)).toEqual([]);
    expect(detectAnswerSections('See the Badges section.', { ...records, badges: { items: [] } })).toEqual([]);
    expect(detectAnswerSections('See the Badges section.', { ...records, badges: { unavailable: true } })).toEqual([]);
  });

  it('matches whole names only', () => {
    // "Java" must not match inside "JavaScript".
    expect(detectAnswerSections('He uses JavaScript, React and Laravel.', records)).toEqual(['techstack']);
  });
});
