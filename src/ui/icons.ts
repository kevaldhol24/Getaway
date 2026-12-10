/**
 * The game's icons: small inline SVGs, coloured by `currentColor` so CSS picks the colour. Any element with
 * `data-icon="name"` gets its icon filled in by `fillIcons()` at start-up. Drawn here, so nothing to credit.
 */
const svg = (body: string, view = '0 0 24 24') => `<svg viewBox="${view}" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  heart: svg('<path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.2 0 3.6 1.2 5.3 3 1.7-1.8 3.1-3 5.3-3 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" fill="currentColor"/>'),
  cash: svg('<circle cx="12" cy="12" r="10.5" fill="currentColor"/><circle cx="12" cy="12" r="7.8" fill="none" stroke="#111214" stroke-opacity="0.35" stroke-width="1.4"/><path d="M15.2 9c-.6-1-1.7-1.5-3.2-1.5-1.8 0-3 .9-3 2.2 0 2.9 6.4 1.7 6.4 4.7 0 1.4-1.3 2.3-3.4 2.3-1.5 0-2.8-.6-3.4-1.6M12 5.5v13" fill="none" stroke="#111214" stroke-width="2" stroke-linecap="round"/>'),
  wreck: svg('<path d="M12 2l2.4 5.6L20 5l-2.6 5.6L23 12l-5.6 1.4L20 19l-5.6-2.6L12 22l-2.4-5.6L4 19l2.6-5.6L1 12l5.6-1.4L4 5l5.6 2.6z" fill="currentColor"/>'),
  clock: svg('<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="3"/><path d="M12 7v5l3.5 2.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'),
  pause: svg('<rect x="6" y="5" width="4.5" height="14" rx="1.5" fill="currentColor"/><rect x="13.5" y="5" width="4.5" height="14" rx="1.5" fill="currentColor"/>'),
  bolt: svg('<path d="M14 1L4 14h6.5L9 23l11-14h-6.8z" fill="currentColor"/>'),
  star: svg('<path d="M12 1.8l3.1 6.4 7 1-5.1 4.9 1.2 7L12 17.8 5.8 21.1 7 14.1 1.9 9.2l7-1z" fill="currentColor" stroke="#111214" stroke-width="1.2" stroke-linejoin="round"/>'),
  flag: svg('<path d="M5 22V3" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M6 4h13l-3 4.5 3 4.5H6z" fill="currentColor"/>'),
  drift: svg('<path d="M4 18c0-7 5-12 12-12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M13 2l5 4-5 4z" fill="currentColor"/><circle cx="5" cy="19" r="2.5" fill="currentColor"/>'),
  smash: svg('<rect x="3" y="11" width="8" height="8" rx="1" fill="currentColor"/><rect x="13" y="11" width="8" height="8" rx="1" fill="currentColor"/><rect x="8" y="3" width="8" height="7" rx="1" fill="currentColor" transform="rotate(-12 12 6)"/>'),
  grab: svg('<rect x="4" y="8" width="16" height="12" rx="2" fill="currentColor"/><path d="M8 8V6a4 4 0 0 1 8 0v2" fill="none" stroke="currentColor" stroke-width="2.6"/>'),
  shield: svg('<path d="M12 2l9 3.5V11c0 5.5-3.8 9.6-9 11-5.2-1.4-9-5.5-9-11V5.5z" fill="currentColor"/>'),
  gear: svg('<path d="M10.3 2h3.4l.5 2.6 1.9.8 2.2-1.5 2.4 2.4-1.5 2.2.8 1.9 2.6.5v3.4l-2.6.5-.8 1.9 1.5 2.2-2.4 2.4-2.2-1.5-1.9.8-.5 2.6h-3.4l-.5-2.6-1.9-.8-2.2 1.5-2.4-2.4 1.5-2.2-.8-1.9L2 13.7v-3.4l2.6-.5.8-1.9-1.5-2.2 2.4-2.4 2.2 1.5 1.9-.8z" fill="currentColor"/><circle cx="12" cy="12" r="3.6" fill="#111214"/>'),
  trophy: svg('<path d="M7 3h10v5a5 5 0 0 1-10 0zM7 5H3.5a3.5 3.5 0 0 0 4 4.5M17 5h3.5a3.5 3.5 0 0 1-4 4.5M12 13v4M8 21h8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
  chevron: svg('<path d="M9 4l8 8-8 8" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>'),
  lock: svg('<rect x="5" y="10.5" width="14" height="10.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/>'),
  check: svg('<path d="M4.5 12.5l5 5L19.5 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>'),
  /** Edge arrow: a chunky chevron pointing up (the HUD rotates it). */
  arrow: svg('<path d="M16 2L30 26 16 20 2 26z" fill="currentColor" stroke="#0b141c" stroke-width="2.5" stroke-linejoin="round"/>', '0 0 32 28'),
} as const;

export type IconName = keyof typeof ICONS;

/** Puts the icon into every `[data-icon]` element under `root`. */
export function fillIcons(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-icon]').forEach((el) => {
    const svgText = ICONS[el.dataset.icon as IconName];
    if (svgText) el.innerHTML = svgText;
  });
}
