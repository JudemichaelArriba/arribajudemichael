import gsap from 'gsap';

/**
 * Eases a looping tween to a halt (0) and back (1) rather than calling pause()/resume():
 * a hard stop mid-travel feels like a snag.
 */
export function rampSpeed(tween: gsap.core.Tween | null, speed: 0 | 1) {
    if (!tween) return;
    gsap.to(tween, {
        timeScale: speed,
        duration: speed === 0 ? 0.45 : 0.7,
        ease: speed === 0 ? 'power3.out' : 'power2.inOut',
        overwrite: true,
    });
}
