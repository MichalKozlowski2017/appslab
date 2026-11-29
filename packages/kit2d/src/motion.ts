/**
 * Reduced motion: one switch for every animation in the kit. When it is on, bounces, squishes, shakes and
 * idle loops stay still and only plain confirmations remain (things still appear, move and fade).
 *
 * Off by default, so existing games are unchanged. A game opts in with `motion.followSystem()` (the
 * phone's accessibility setting) and/or sets `motion.reduced` from its own settings.
 */
export const motion = {
  reduced: false,

  /** Scales an animation amount: zero when motion is reduced. */
  amount(value: number): number {
    return this.reduced ? 0 : value;
  },

  /** Follows the system setting (prefers-reduced-motion), also when it changes. Returns a stop function. */
  followSystem(): () => void {
    if (typeof window === 'undefined' || !window.matchMedia) return () => {};
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.reduced = query.matches;
    const onChange = (e: MediaQueryListEvent) => {
      this.reduced = e.matches;
    };
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  },
};
