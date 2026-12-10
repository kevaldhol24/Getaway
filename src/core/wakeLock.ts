/**
 * Keeps the screen awake while the game is open (Keval, 10 Dec 2026: the phone locked during play, since steering is
 * holding the screen, which doesn't count as activity on some phones). Uses the Screen Wake Lock API where the
 * browser has it (Android Chrome, recent Safari); the browser drops the lock whenever the page is hidden, so it is
 * asked for again on every tap and whenever the page comes back. Quietly does nothing where it isn't supported.
 */

type WakeLockSentinel = { released: boolean; addEventListener: (type: 'release', fn: () => void) => void };
type WakeLockNavigator = Navigator & { wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinel> } };

let lock: WakeLockSentinel | null = null;
let asking = false;

async function keepAwake(): Promise<void> {
  const nav = navigator as WakeLockNavigator;
  if (!nav.wakeLock || asking || (lock && !lock.released) || document.visibilityState !== 'visible') return;
  asking = true;
  try {
    lock = await nav.wakeLock.request('screen');
    lock.addEventListener('release', () => (lock = null));
  } catch {
    // Not allowed right now (no tap yet, low battery mode, or an iframe without permission): try on the next tap.
  } finally {
    asking = false;
  }
}

/** Asks for the wake lock now, on every tap and key, and when the page is shown again. */
export function stayAwake(): void {
  void keepAwake();
  addEventListener('pointerup', () => void keepAwake(), { passive: true });
  addEventListener('keydown', () => void keepAwake(), { passive: true });
  document.addEventListener('visibilitychange', () => void keepAwake());
}
