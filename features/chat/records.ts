import 'server-only';

import { BADGES_SECTION, CONTACT_CHANNELS, type JumpTargetId } from '@/lib/site';
import { TECH_CATEGORIES } from '@/lib/techStack';
import {
    listBadgesForChat,
    listCertificatesForChat,
    listExperiencesForChat,
    listProjectsForChat,
    type ChatBadge,
    type ChatCertificate,
    type ChatExperience,
    type ChatProject,
    type ChatToolResult,
} from './portfolioData';

// Every answer is grounded in the complete published records, given to the model up front on
// each request. (Tool calls were optional, and smaller fallback models sometimes skipped them and
// invented projects or jobs.) The data comes from the same cached public queries.

export interface PortfolioRecords {
    projects: ChatToolResult<ChatProject>;
    experiences: ChatToolResult<ChatExperience>;
    certificates: ChatToolResult<ChatCertificate>;
    badges: ChatToolResult<ChatBadge>;
}

export async function loadPortfolioRecords(): Promise<PortfolioRecords> {
    const [projects, experiences, certificates, badges] = await Promise.all([
        listProjectsForChat(),
        listExperiencesForChat(),
        listCertificatesForChat(),
        listBadgesForChat(),
    ]);
    return { projects, experiences, certificates, badges };
}

function itemsOf<T>(result: ChatToolResult<T>): T[] {
    return 'items' in result ? result.items : [];
}

/**
 * Text as it is compared: models type narrow spaces, non-breaking hyphens and curly quotes where a
 * record has plain ones, and titles are entered by hand.
 */
function foldText(text: string): string {
    return text
        .replace(/\s+/g, ' ')
        .replace(/[\u2010-\u2015\u2212]/g, '-')
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201c\u201d]/g, '"')
        .trim()
        .toLowerCase();
}

/** Some courses give both a certificate and a badge; Jude enters those under the same title. */
function findSameCourse<T extends { title: string }>(title: string, items: readonly T[]): T | undefined {
    return items.find((item) => foldText(item.title) === foldText(title));
}

function formatBadge(badge: ChatBadge, index: number, certificates: readonly ChatCertificate[]): string {
    const certificate = findSameCourse(badge.title, certificates);
    return [
        `${index + 1}. Title: ${badge.title}`,
        `Issuer: ${badge.issuer}`,
        `Type: ${badge.type ?? 'not listed'}`,
        ...(certificate ? [`Same course as his certificate from ${certificate.issuer}`] : []),
    ].join(' | ');
}

function formatList<T>(
    heading: string,
    noun: string,
    result: ChatToolResult<T>,
    formatItem: (item: T, index: number) => string,
): string {
    if ('unavailable' in result) {
        return `## ${heading}\nUnavailable right now. Say you can't load his ${noun} at the moment and suggest trying again later. Do not list or describe any ${noun}.`;
    }
    if (result.items.length === 0) {
        return `## ${heading}\nNone published yet.`;
    }
    return `## ${heading} (complete list: ${result.items.length})\n${result.items.map(formatItem).join('\n')}`;
}

/** The records block of the instructions. Plain, labelled fields the model can quote exactly. */
export function formatPortfolioRecords(records: PortfolioRecords): string {
    return [
        formatList('Projects', 'projects', records.projects, (project, index) =>
            [
                `${index + 1}. Title: ${project.title}`,
                `   Category: ${project.category}`,
                `   Technologies: ${project.tags.length ? project.tags.join(', ') : 'not listed'}`,
                `   GitHub: ${project.githubUrl ?? 'not listed'}`,
                `   Description: ${project.description}`,
            ].join('\n'),
        ),
        formatList('Experience', 'experience', records.experiences, (experience, index) =>
            [
                `${index + 1}. Title: ${experience.title}`,
                `   Subtitle: ${experience.subtitle}`,
                `   Date: ${experience.dateLabel}`,
                `   Status: ${experience.status === 'active' ? 'ongoing' : 'completed'}`,
                `   Description: ${experience.description}`,
            ].join('\n'),
        ),
        formatList('Certificates', 'certificates', records.certificates, (certificate, index) =>
            `${index + 1}. Title: ${certificate.title} | Issuer: ${certificate.issuer}`,
        ),
        formatList('Badges', 'badges', records.badges, (badge, index) =>
            formatBadge(badge, index, itemsOf(records.certificates)),
        ),
    ].join('\n\n');
}

function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function mentions(text: string, phrase: string): boolean {
    const folded = foldText(phrase);
    if (folded.length < 3) return false;
    return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(folded)}(?![\\p{L}\\p{N}])`, 'u').test(foldText(text));
}

const TECH_NAMES = TECH_CATEGORIES.flatMap((category) => category.technologies.map((tech) => tech.name));
const TECH_MENTIONS_FOR_SECTION = 3;

// Ways an answer sends a visitor to Jude: his email or LinkedIn, or the Contact section/form.
// GitHub does not count on its own, since project answers link to repositories there.
const CONTACT_MENTIONS = [
    ...CONTACT_CHANNELS.filter((channel) => channel.id !== 'github').map((channel) =>
        channel.href.replace(/^mailto:/, ''),
    ),
    'Contact section',
    'Contact form',
];

const BADGE_WORD = /\bbadges?\b/i;
// English, and Tagalog/Bisaya "sertipiko".
const CERTIFICATE_WORD = /certificat|sertipik/i;

/**
 * Which parts of the site an answer actually talks about, for the "Jump to" buttons. Deterministic:
 * a part counts only when the answer names one of its real records (or several technologies).
 * A badge and a certificate can share a title, so the wording decides which of them is meant.
 */
export function detectAnswerSections(answer: string, records: PortfolioRecords): JumpTargetId[] {
    const sections = new Set<JumpTargetId>();
    const badges = itemsOf(records.badges);
    const namesBadges = BADGE_WORD.test(answer);
    const isOnlyAboutBadges = namesBadges && !CERTIFICATE_WORD.test(answer);

    if (itemsOf(records.experiences).some((experience) => mentions(answer, experience.title))) {
        sections.add('experience');
    }
    if (TECH_NAMES.filter((name) => mentions(answer, name)).length >= TECH_MENTIONS_FOR_SECTION) {
        sections.add('techstack');
    }
    if (
        itemsOf(records.projects).some((project) => mentions(answer, project.title)) ||
        itemsOf(records.certificates).some(
            ({ title }) => mentions(answer, title) && !(isOnlyAboutBadges && findSameCourse(title, badges)),
        )
    ) {
        sections.add('projects');
    }
    if (
        badges.length > 0 &&
        (mentions(answer, `${BADGES_SECTION.label} section`) ||
            (namesBadges && badges.some((badge) => mentions(answer, badge.title))))
    ) {
        sections.add(BADGES_SECTION.id);
    }
    if (CONTACT_MENTIONS.some((phrase) => mentions(answer, phrase))) {
        sections.add('contact');
    }

    return [...sections];
}
