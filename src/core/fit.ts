/**
 * Screen-size fit (v0.32.0). Every screen is drawn for a 844 x 390 landscape phone; `--fit` scales the parts marked
 * `.fit` (and sizes that use it) so they keep the same look on every device: a little smaller on short phones, bigger
 * on tablets and PCs. The smaller of the two ratios wins, so nothing runs off a narrow (4:3) or short screen.
 */
const DESIGN = { w: 844, h: 390 };
/** Never shrink past this (text stays readable) or grow past this (a 4K monitor doesn't get giant buttons). */
const MIN = 0.8;
const MAX = 2.2;

export function fitUi(): number {
  const k = Math.min(MAX, Math.max(MIN, Math.min(innerHeight / DESIGN.h, innerWidth / DESIGN.w)));
  document.documentElement.style.setProperty('--fit', k.toFixed(3));
  return k;
}
