/**
 * Steering: hold the left or right half of the screen (each finger counted separately; both halves = straight), or
 * A / D / arrow keys (read by physical position). Other keys: 1-3 pick a card, P pauses, Space / Enter (re)starts.
 */
export class Input {
  private keys = new Set<string>();
  private touches = new Map<number, -1 | 1>();
  /** Called on a key press that isn't steering. */
  onKey: (code: string) => void = () => {};

  constructor(private area: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.onKey(e.code);
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => {
      this.keys.clear();
      this.touches.clear();
    });
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.touches.set(e.pointerId, e.clientX < innerWidth / 2 ? -1 : 1);
    };
    const move = (e: PointerEvent) => {
      if (this.touches.has(e.pointerId)) this.touches.set(e.pointerId, e.clientX < innerWidth / 2 ? -1 : 1);
    };
    const up = (e: PointerEvent) => this.touches.delete(e.pointerId);
    area.addEventListener('pointerdown', down);
    area.addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  }

  /** Turbo buttons held now (there's one in each bottom corner). */
  private turboHeld = new Set<HTMLElement>();

  /** Hooks an on-screen button that holds turbo while pressed. */
  bindTurbo(el: HTMLElement): void {
    const on = (e: PointerEvent) => {
      e.preventDefault();
      this.turboHeld.add(el);
      el.classList.add('on');
    };
    const off = () => {
      this.turboHeld.delete(el);
      el.classList.remove('on');
    };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('pointerleave', off);
  }

  /** Turbo held: X or Space, or the on-screen button. */
  boost(): boolean {
    return this.turboHeld.size > 0 || this.keys.has('KeyX') || this.keys.has('Space');
  }

  /** -1 left (anticlockwise), 0 straight, 1 right. */
  steer(): number {
    let left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    let right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    for (const side of this.touches.values()) {
      if (side < 0) left = true;
      else right = true;
    }
    return (right ? 1 : 0) - (left ? 1 : 0);
  }

  /** Handbrake held (experiment): both halves of the screen, both steering keys, or S / down. */
  brake(): boolean {
    const keys = this.keys.has('KeyS') || this.keys.has('ArrowDown') || ((this.keys.has('KeyA') || this.keys.has('ArrowLeft')) && (this.keys.has('KeyD') || this.keys.has('ArrowRight')));
    const sides = [...this.touches.values()];
    return keys || (sides.includes(-1) && sides.includes(1));
  }

  /** Which halves are held (for the touch hint). */
  held(): { left: boolean; right: boolean } {
    const sides = [...this.touches.values()];
    return { left: sides.includes(-1), right: sides.includes(1) };
  }

  clearTouches(): void {
    this.touches.clear();
  }

  get element(): HTMLElement {
    return this.area;
  }
}
