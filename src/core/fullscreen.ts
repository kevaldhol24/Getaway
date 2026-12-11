/**
 * Phones: full screen and landscape (Keval, 8 Dec 2026). Browsers only allow full screen from a tap, so the first tap
 * anywhere (and every Drive) asks for it, then locks the screen to landscape (Android Chrome; it needs full screen
 * first). Where that can't work (iPhone Safari has no full screen for pages), a "turn your phone" cover shows while
 * the phone is upright, and the web manifest makes a home-screen install open full screen in landscape.
 * Desktop browsers are left alone: full screen there is the portal's button, and a surprise one is annoying.
 */

/** A phone or tablet: touch first, no mouse. */
const isTouch = () => matchMedia('(pointer: coarse)').matches;

/** Running inside the Capacitor Android app (Capacitor's bridge puts `window.Capacitor` on the page). */
const isNativeApp = () =>
  !!(window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();

type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void> };

/** Asks for full screen and the landscape lock; quietly does nothing where the browser says no. */
export async function goFullscreen(): Promise<void> {
  // The Android app is already full screen and locked to landscape by its own activity (tools/android/).
  if (!isTouch() || isNativeApp()) return;
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
  try {
    if (!document.fullscreenElement) {
      if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
      else await el.webkitRequestFullscreen?.();
    }
  } catch {
    // Not allowed here (e.g. iPhone, or a portal iframe without allowfullscreen).
  }
  try {
    await (screen.orientation as LockableOrientation | undefined)?.lock?.('landscape');
  } catch {
    // No lock (iPhone, desktop, or not full screen): the rotate cover handles upright phones.
  }
}

/** Hooks the first tap (and every later one until it works) to ask for full screen. */
export function autoFullscreen(): void {
  const tap = () => {
    void goFullscreen();
  };
  // pointerup counts as a user gesture for full screen in every browser that supports it.
  addEventListener('pointerup', tap, { passive: true });
  addEventListener('keydown', tap, { passive: true });
}
