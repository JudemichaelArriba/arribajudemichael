'use client';

import { useEffect, useState, type RefObject } from 'react';

/** One screen ahead, so pictures are usually ready by the time they arrive. */
const LOAD_MARGIN = '100% 0px';

/**
 * Turns true, and stays true, once the element is within one screen of the viewport.
 *
 * For content that a scroll reveal keeps clipped shut: IntersectionObserver (and the browser's own
 * lazy loading) treats clipped content as off screen, so it would only start loading during its
 * reveal. Observe a parent that is never clipped and load everything inside when this turns true.
 * Without IntersectionObserver it stays false and the content's own lazy loading applies.
 */
export function useNearScreen(ref: RefObject<Element | null>, enabled = true): boolean {
    const [isNear, setIsNear] = useState(false);

    useEffect(() => {
        const element = ref.current;
        if (isNear || !enabled || !element || typeof IntersectionObserver === 'undefined') return;
        const observer = new IntersectionObserver((entries) => {
            if (!entries.some((entry) => entry.isIntersecting)) return;
            setIsNear(true);
            observer.disconnect();
        }, { rootMargin: LOAD_MARGIN });
        observer.observe(element);
        return () => observer.disconnect();
    }, [ref, enabled, isNear]);

    return isNear;
}
