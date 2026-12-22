'use client';

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import { isPreloading } from '@/lib/animations/preloaderHold';
import { rampSpeed } from '@/lib/animations/rampSpeed';
import { REDUCED_MOTION_QUERY } from '@/lib/breakpoints';
import { useMediaQuery } from '@/lib/useMediaQuery';

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** Travel speed of the line, in pixels per second. */
const SPEED = 60;

/** Set on the line while it moves; the markup switches its layout on it. */
const MOVING_ATTRIBUTE = 'data-moving';

const MOTION_CONDITIONS = { any: 'all', reduce: REDUCED_MOTION_QUERY };

type HoldReason = 'pointer' | 'focus';

/**
 * The width of one pass of the badges when the line can loop, or 0 when it must stand still.
 * Two copies travel past the screen, so a badge meets its own copy unless one pass is at least a
 * screen longer than the widest badge.
 */
function measureLoop(line: HTMLElement): number {
    const list = line.querySelector<HTMLElement>('[data-badges-list]');
    if (!list) return 0;

    // Measured in the moving layout (one row), then put back before anything is painted.
    const wasMoving = line.hasAttribute(MOVING_ATTRIBUTE);
    line.setAttribute(MOVING_ATTRIBUTE, '');
    const pass = list.getBoundingClientRect().width;
    const widest = Math.max(0, ...Array.from(list.children, (item) => item.getBoundingClientRect().width));
    if (!wasMoving) line.removeAttribute(MOVING_ATTRIBUTE);

    return pass - widest >= line.clientWidth ? pass : 0;
}

/**
 * Motion for the badges. The reveal is scrubbed like the rest of the site: the header rises, then
 * the line wipes in from the left. Once there are enough badges to fill the screen the line also
 * travels, and it eases to a stop while a pointer or keyboard focus is on it.
 *
 * Returns whether the line travels; the second copy of the badges is only needed then.
 */
export function useBadgeLoop(blockRef: RefObject<HTMLDivElement | null>, itemsKey: string): boolean {
    const reduced = useMediaQuery(REDUCED_MOTION_QUERY);
    const [pass, setPass] = useState(0);
    const moving = pass > 0 && !reduced;

    const tweenRef = useRef<gsap.core.Tween | null>(null);
    // Kept while a resize rebuilds the tween, so the line carries on from where it was.
    const progressRef = useRef(0);
    const holdsRef = useRef(new Set<HoldReason>());

    // Runs once on start, then whenever the screen width changes or the fonts arrive.
    useEffect(() => {
        const line = blockRef.current?.querySelector<HTMLElement>('[data-badges-line]');
        if (!line || typeof ResizeObserver === 'undefined') return;
        let active = true;
        let width = -1;
        const observer = new ResizeObserver(() => {
            if (line.clientWidth === width) return;
            width = line.clientWidth;
            setPass(measureLoop(line));
        });
        observer.observe(line);
        document.fonts?.ready.then(() => {
            if (active) setPass(measureLoop(line));
        });
        return () => {
            active = false;
            observer.disconnect();
        };
    }, [blockRef, itemsKey]);

    // Streams in after the sections below were set up, and its height moves them: re-sort triggers
    // into document order and re-measure (the preloader does it on the first load).
    useEffect(() => {
        const frame = window.requestAnimationFrame(() => {
            ScrollTrigger.sort();
            if (!isPreloading()) ScrollTrigger.refresh();
        });
        return () => window.cancelAnimationFrame(frame);
    }, [itemsKey, moving]);

    useGSAP(
        () => {
            const block = blockRef.current;
            if (!block) return;
            const mm = gsap.matchMedia();
            mm.add(MOTION_CONDITIONS, (context) => {
                if (context.conditions?.reduce) return;

                gsap.timeline({
                    defaults: { ease: 'power2.out', duration: 0.6 },
                    scrollTrigger: { trigger: block, start: 'top 85%', end: 'top 50%', scrub: 0.6, invalidateOnRefresh: true },
                })
                    .fromTo('[data-badges-title]', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0 }, 0)
                    .fromTo('[data-badges-lead]', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0 }, 0.1);

                gsap.fromTo(
                    '[data-badges-line]',
                    { clipPath: 'inset(0% 100% 0% 0%)' },
                    {
                        clipPath: 'inset(0% 0% 0% 0%)',
                        ease: 'power2.out',
                        scrollTrigger: { trigger: '[data-badges-line]', start: 'top 92%', end: 'top 58%', scrub: 0.6, invalidateOnRefresh: true },
                    },
                );
            }, block);
            return () => mm.revert();
        },
        { scope: blockRef, dependencies: [itemsKey], revertOnUpdate: true },
    );

    // The travel itself. The track holds two identical passes, so -50% ends where it began. A plain
    // effect rather than useGSAP, which resets the tween before its cleanup could note the position.
    useLayoutEffect(() => {
        const block = blockRef.current;
        const track = block?.querySelector<HTMLElement>('[data-badges-track]');
        if (!moving || !block || !track) return;
        const tween = gsap.fromTo(
            track,
            { xPercent: 0 },
            { xPercent: -50, duration: pass / SPEED, ease: 'none', repeat: -1 },
        );
        tween.progress(progressRef.current).timeScale(holdsRef.current.size > 0 ? 0 : 1);
        tweenRef.current = tween;

        // No work while nobody can see it. The block is watched because the line is clipped.
        const visibility = typeof IntersectionObserver === 'undefined'
            ? null
            : new IntersectionObserver(([entry]) => tween.paused(!entry.isIntersecting));
        visibility?.observe(block);

        return () => {
            visibility?.disconnect();
            progressRef.current = tween.progress();
            gsap.killTweensOf(tween);
            tween.revert();
            tweenRef.current = null;
        };
    }, [blockRef, moving, pass, itemsKey]);

    useEffect(() => {
        const block = blockRef.current;
        const line = block?.querySelector<HTMLElement>('[data-badges-line]');
        if (!block || !line) return;
        const holds = holdsRef.current;

        const hold = (reason: HoldReason) => {
            const wasHeld = holds.size > 0;
            holds.add(reason);
            if (!wasHeld) rampSpeed(tweenRef.current, 0);
        };
        const release = (reason: HoldReason) => {
            if (holds.delete(reason) && holds.size === 0) rampSpeed(tweenRef.current, 1);
        };

        /** Stops with the focused badge lined up with the page content. */
        const bringIntoView = (badge: HTMLElement) => {
            const tween = tweenRef.current;
            const track = line.querySelector<HTMLElement>('[data-badges-track]');
            const title = block.querySelector<HTMLElement>('[data-badges-title]');
            if (!tween || !track || !title) return;
            const trackBox = track.getBoundingClientRect();
            const offset = badge.getBoundingClientRect().left - trackBox.left;
            const travelled = Math.max(0, offset - title.getBoundingClientRect().left);
            gsap.to(tween, { timeScale: 0, progress: travelled / (trackBox.width / 2), duration: 0.45, ease: 'power3.out', overwrite: true });
        };

        // A finger enters when it touches and leaves when it lifts or starts scrolling the page,
        // so one pair of events covers mouse, pen and touch.
        const onPointerEnter = () => hold('pointer');
        const onPointerLeave = () => release('pointer');
        const onFocusIn = (event: FocusEvent) => {
            const target = event.target;
            // A mouse click focuses the link too, but the pointer already holds the line then.
            if (!(target instanceof HTMLElement) || !target.matches(':focus-visible')) return;
            hold('focus');
            bringIntoView(target);
        };
        const onFocusOut = (event: FocusEvent) => {
            if (event.relatedTarget instanceof Node && line.contains(event.relatedTarget)) return;
            release('focus');
        };

        line.addEventListener('pointerenter', onPointerEnter);
        line.addEventListener('pointerleave', onPointerLeave);
        line.addEventListener('focusin', onFocusIn);
        line.addEventListener('focusout', onFocusOut);
        return () => {
            line.removeEventListener('pointerenter', onPointerEnter);
            line.removeEventListener('pointerleave', onPointerLeave);
            line.removeEventListener('focusin', onFocusIn);
            line.removeEventListener('focusout', onFocusOut);
            holds.clear();
        };
    }, [blockRef]);

    return moving;
}
