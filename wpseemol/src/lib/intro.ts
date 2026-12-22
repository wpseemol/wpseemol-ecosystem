/**
 * One promise the whole app can await before playing an entrance animation.
 *
 * Without this, the hero types itself out behind the intro curtain and the
 * visitor arrives at a page that has already finished animating. The safety
 * timeout matters: if the intro ever fails to mount or throws, the page still
 * reveals itself rather than staying invisible forever.
 */

let resolveReady: () => void = () => {};

export const introDone: Promise<void> =
  typeof window === 'undefined'
    ? Promise.resolve()
    : new Promise<void>((resolve) => {
        resolveReady = resolve;
        window.setTimeout(resolve, 4000);
      });

export function finishIntro() {
  resolveReady();
}

/** Shown once per tab. A repeat visitor within a session skips straight in. */
export const INTRO_SEEN_KEY = 'wpseemol-intro-seen';

export function shouldPlayIntro() {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    return sessionStorage.getItem(INTRO_SEEN_KEY) !== '1';
  } catch {
    return true;
  }
}

/**
 * Runs in <head> before first paint. The overlay is in the server HTML but
 * hidden by CSS unless `<html data-intro="play">`, so a first visit in a tab
 * never flashes the page before the counter, and a repeat visit never flashes
 * the counter.
 */
export const introInitScript = `(function(){try{var d=document.documentElement;if(window.matchMedia('(prefers-reduced-motion: reduce)').matches||sessionStorage.getItem('${INTRO_SEEN_KEY}')==='1'){d.setAttribute('data-intro','skip')}else{d.setAttribute('data-intro','play')}}catch(e){document.documentElement.setAttribute('data-intro','play')}})();`;

export function markIntroSeen() {
  try {
    sessionStorage.setItem(INTRO_SEEN_KEY, '1');
  } catch {
    /* private mode — the intro just plays again next load */
  }
}
