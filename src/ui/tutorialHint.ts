/**
 * The first-run tutorial's hints (src/sim/tutorial.ts holds the steps): while a step waits for its press, a thumb
 * pulses where to press, with what it does. Right half, then left half, then the two turbo buttons (either works).
 * Reads the run only; never takes a touch (the overlay is pointer-events: none).
 */
import { hinting } from '../sim/tutorial';
import type { Run } from '../sim/state';

/** A thumb seen from above, tip up: white pad with a nail, charcoal edge (Night Shift colours). */
const THUMB = `<svg viewBox="0 0 64 110" aria-hidden="true"><path d="M8 108 C6 74 4 46 9 26 C14 6 50 6 55 26 C60 46 58 74 56 108" fill="#f2f2f0" stroke="#111214" stroke-width="4" stroke-linejoin="round"/><path d="M19 30 C19 15 45 15 45 30 L44 43 C39 48 25 48 20 43 Z" fill="#d6d6d0" stroke="#111214" stroke-width="3" stroke-linejoin="round"/><path d="M18 72 C26 76 38 76 46 72" fill="none" stroke="#9a9a94" stroke-width="3" stroke-linecap="round"/></svg>`;

const TEXT = {
  right: ['Hold right side', 'to turn right'],
  left: ['Hold left side', 'to turn left'],
  turbo: ['Hold turbo', 'for a burst of speed'],
} as const;

export class TutorialHint {
  private el: HTMLElement;
  private shown: string | null = null;

  constructor() {
    this.el = document.getElementById('tutorial')!;
    this.el.querySelectorAll<HTMLElement>('.t-thumb').forEach((t) => (t.innerHTML = `<i class="t-ring"></i>${THUMB}`));
  }

  update(run: Run | null): void {
    const stage = run?.tutorial?.stage;
    const show = stage && hinting(stage) ? stage : null;
    if (show === this.shown) return;
    this.shown = show;
    this.el.className = show ? 'on' : '';
    this.el.dataset.step = show ?? '';
    if (!show) return;
    const [big, small] = TEXT[show as keyof typeof TEXT];
    this.el.querySelector('.t-big')!.textContent = big;
    this.el.querySelector('.t-small')!.textContent = small;
    // The turbo thumbs sit on the turbo buttons, wherever the screen size puts them.
    if (show === 'turbo')
      for (const side of ['l', 'r'] as const) {
        const b = document.getElementById(`btn-turbo-${side}`)!.getBoundingClientRect();
        const t = this.el.querySelector<HTMLElement>(`.t-thumb.turbo-${side}`)!;
        t.style.left = `${b.left + b.width / 2}px`;
        t.style.top = `${b.top + b.height / 2}px`;
      }
  }
}
