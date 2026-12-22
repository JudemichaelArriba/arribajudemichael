'use client';

import { useRef } from 'react';
import Image from 'next/image';
import { ArrowUpRight } from 'lucide-react';

import type { PublicBadgeDto } from '@/features/admin/badges/types';
import { useNearScreen } from '@/lib/useNearScreen';

import { FOCUS_RING, MONO_LABEL, badgeSummary } from './showcase';
import { useBadgeLoop } from './useBadgeLoop';

const INTRO = 'Digital credentials. Each one opens its public record from the issuer.';

/** The widest a badge picture is ever shown. */
const PICTURE_SIZES = '160px';

interface BadgeListProps {
    badges: PublicBadgeDto[];
    loadPictures: boolean;
    /** The second pass of a moving line: visible and clickable, but not announced or tabbed to. */
    isCopy?: boolean;
}

function BadgeList({ badges, loadPictures, isCopy = false }: BadgeListProps) {
    return (
        <ul
            data-badges-list={isCopy ? undefined : ''}
            aria-label={isCopy ? undefined : 'Badges'}
            aria-hidden={isCopy || undefined}
            className="flex flex-wrap gap-x-[clamp(2rem,4vw,3.5rem)] group-data-moving/line:flex-none group-data-moving/line:flex-nowrap group-data-moving/line:gap-x-0"
        >
            {badges.map((badge) => (
                <li key={badge.id} className="flex min-w-0 group-data-moving/line:flex-none">
                    {/* While a badge is hovered, the others step back. */}
                    <a
                        href={badge.verifyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        tabIndex={isCopy ? -1 : undefined}
                        draggable={false}
                        className={`group/badge flex min-w-0 items-center gap-[clamp(1.1rem,2vw,2rem)] py-[clamp(1.5rem,3vw,2.5rem)] text-[var(--text)] transition-opacity duration-[400ms] [perspective:900px] group-data-moving/line:px-[clamp(1.75rem,3.6vw,3.5rem)] motion-reduce:transition-none [@media(hover:hover)]:group-has-[a:hover]/line:[&:not(:hover)]:opacity-30 ${FOCUS_RING} focus-visible:ring-inset`}
                    >
                        {/* The title beside it says the same, so the picture has no text of its own. */}
                        <span className="relative block aspect-[29/32] w-[clamp(6rem,11vw,10rem)] flex-none transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:group-hover/badge:[transform:rotateY(-14deg)_scale(1.05)] motion-reduce:transition-none">
                            <Image
                                src={badge.imageUrl}
                                alt=""
                                fill
                                sizes={PICTURE_SIZES}
                                loading={loadPictures ? 'eager' : 'lazy'}
                                draggable={false}
                                className="select-none object-contain"
                            />
                        </span>
                        <span className="grid min-w-0 justify-items-start gap-2.5">
                            <span className={MONO_LABEL}>
                                {badge.label ? `${badge.issuer} · ${badge.label}` : badge.issuer}
                            </span>
                            <h4 className="max-w-[24em] font-[family-name:var(--font-hero)] text-[clamp(1.4rem,2.5vw,2.25rem)] font-normal leading-[1.08] tracking-[-0.02em] [overflow-wrap:anywhere] [text-wrap:balance]">
                                {badge.title}
                            </h4>
                            <span className="mt-1.5 inline-flex items-center gap-2 border-b border-current pb-1 font-mono text-[11px] font-bold uppercase leading-normal tracking-[0.12em]">
                                Verify badge
                                <ArrowUpRight aria-hidden="true" size={13} strokeWidth={2} />
                            </span>
                            <span className="sr-only">(opens in a new tab)</span>
                        </span>
                    </a>
                </li>
            ))}
        </ul>
    );
}

/**
 * Digital badges as one line across the whole page, below the certificates: the hero's role line
 * with badges in it. A few badges stand still, lined up with the page content and wrapping onto
 * more rows if needed. Once there are enough to fill the screen the line travels (`useBadgeLoop`
 * sets `data-moving`) and a second copy makes the loop seamless.
 */
export default function BadgeLoop({ badges }: { badges: PublicBadgeDto[] }) {
    const blockRef = useRef<HTMLDivElement>(null);
    const loadPictures = useNearScreen(blockRef);
    const moving = useBadgeLoop(blockRef, badges.map((badge) => badge.id).join('|'));

    return (
        <div ref={blockRef}>
            <div className="mx-auto flex w-full max-w-7xl flex-col gap-[1.125rem] px-5 pt-[clamp(3rem,6vw,5rem)] md:px-8 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
                <div data-badges-title>
                    <p className={`mb-3.5 ${MONO_LABEL}`}>Badges</p>
                    <h3 className="font-[family-name:var(--font-hero)] text-[clamp(1.9rem,3.2vw,2.75rem)] font-normal leading-[1.06] tracking-[-0.025em] text-[var(--text)] [text-wrap:balance]">
                        {badgeSummary(badges.length)}
                    </h3>
                </div>
                <p data-badges-lead className="max-w-[34ch] text-[0.95rem] leading-[1.7] text-[var(--muted)] lg:text-right">
                    {INTRO}
                </p>
            </div>

            {/* overflow-clip, not hidden: a hidden box still scrolls to a focused link, which would
                shift the track underneath its own animation. */}
            <div
                data-badges-line
                data-moving={moving ? '' : undefined}
                className="group/line mt-[clamp(2.25rem,4.5vw,3.5rem)] overflow-clip border-y border-[var(--hairline)]"
            >
                <div
                    data-badges-track
                    className="mx-auto flex max-w-7xl px-5 group-data-moving/line:mx-0 group-data-moving/line:w-max group-data-moving/line:max-w-none group-data-moving/line:px-0 group-data-moving/line:will-change-transform md:px-8"
                >
                    <BadgeList badges={badges} loadPictures={loadPictures} />
                    {moving && <BadgeList badges={badges} loadPictures={loadPictures} isCopy />}
                </div>
            </div>
        </div>
    );
}
