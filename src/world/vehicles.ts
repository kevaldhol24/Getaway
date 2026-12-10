import type * as THREE from 'three';
import { CARS, type CarId } from '../sim/Tuning';
import { kenney, kenneyReady, kenneyScaled, type KenneyModel } from './kenney';
import { INTERCEPTOR_CAR, PATROL_CAR, carGeometry, crateGeometry, vanGeometry } from './models';

/**
 * Which model each vehicle uses. `kit` true (Settings → Experiments → Car models: Kenney, the default) uses the
 * Kenney Car Kit when it loaded; otherwise the code-made toy models. Sizes match the code-made ones, so hit shapes
 * and shadows stay right.
 */

/** Our cars: Kenney body shape per car, repainted in our own colours (CARS[id].look.body). */
const PLAYER_MODEL: Record<CarId, KenneyModel> = {
  getaway: 'sedan-sports',
  cabbie: 'taxi',
  zippy: 'hatchback-sports',
  mule: 'truck',
  brute: 'sedan',
  hauler: 'delivery',
  bolt: 'race-future',
  rhino: 'suv-luxury',
  comet: 'race',
};

/** Police: patrols as the kit has them; interceptors dark navy; armoured vans dark grey. */
const POLICE_PAINT = { interceptor: { white: 0x3557a8 }, van: { body: 0x2b3038 } };

export type PoliceModel = 'patrol' | 'interceptor' | 'van' | 'crate';

export function playerCarGeometry(id: CarId, kit: boolean): THREE.BufferGeometry {
  const look = CARS[id].look;
  return (kit && kenneyReady() && kenney(PLAYER_MODEL[id], look.length ?? 3.6, { body: look.body })) || carGeometry(look);
}

export function policeGeometry(kind: PoliceModel, kit: boolean): THREE.BufferGeometry {
  if (kit && kenneyReady()) {
    const g =
      kind === 'patrol' ? kenney('police', 3.6) :
      kind === 'interceptor' ? kenney('police', 3.9, POLICE_PAINT.interceptor) :
      kind === 'van' ? kenney('van', 4.7, POLICE_PAINT.van) :
      kenney('box', 1.3);
    if (g) return g;
  }
  return kind === 'patrol' ? PATROL_CAR() : kind === 'interceptor' ? INTERCEPTOR_CAR() : kind === 'van' ? vanGeometry() : crateGeometry();
}

/** Where the flashing light bar sits on a police car (height of the roof, how far back from the middle), in m. */
export function lightBar(kind: 'patrol' | 'interceptor' | 'van', kit: boolean): { roof: number; back: number } {
  if (kit && kenneyReady()) return kind === 'van' ? { roof: 2.3, back: 0.9 } : { roof: 1.55, back: 0.25 };
  return kind === 'van' ? { roof: 2.12, back: 1.2 } : { roof: 1.82, back: 0.6 };
}

/** Car parts thrown out when a police car pops (Kenney debris), and the roadblock cone. */
export const DEBRIS_MODELS = ['debris-door', 'debris-bumper', 'debris-tire', 'debris-plate-a', 'debris-spoiler-a'] as const;
export type DebrisModel = (typeof DEBRIS_MODELS)[number];
/** Kit units to metres, same as the cars (2.55 kit units long = 3.6 m). */
const KIT_SCALE = 3.6 / 2.55;

export function propGeometry(name: DebrisModel | 'cone'): THREE.BufferGeometry | null {
  return kenneyReady() ? kenneyScaled(name, name === 'cone' ? KIT_SCALE * 1.3 : KIT_SCALE) : null;
}
