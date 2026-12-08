// Shared between the curtain and the pages that play an entrance: an entrance
// that starts while the curtain still covers the page would be spent unseen.

export const CURTAIN_LIFT = "whoslooking:curtain-lift";

/**
 * Run `fn` now, or as the curtain starts to lift if it is covering the page.
 * @param {() => void} fn
 * @returns {() => void} cancels the wait
 */
export function whenCurtainClear(fn) {
  if (typeof window === "undefined" || !window.__curtainBusy) {
    fn();
    return () => {};
  }
  window.addEventListener(CURTAIN_LIFT, fn, { once: true });
  return () => window.removeEventListener(CURTAIN_LIFT, fn);
}
