import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Prototype models made in code: chunky toy-like shapes with colours per vertex, so each kind is one geometry and
 * every copy of it is drawn in one call (instancing). Cars face +x (heading 0) and sit on y = 0.
 */

function painted(g: THREE.BufferGeometry, color: number, jitter = 0): THREE.BufferGeometry {
  const geo = g.index ? g.toNonIndexed() : g;
  const n = geo.getAttribute('position').count;
  const c = new THREE.Color(color);
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 3) {
    const k = 1 + (jitter ? (Math.sin(i * 12.9898) * 43758.5453 % 1) * jitter : 0);
    for (let v = 0; v < 3; v++) out.set([c.r * k, c.g * k, c.b * k], (i + v) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(out, 3));
  geo.deleteAttribute('uv');
  return geo;
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: number) =>
  painted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);

const merge = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts)!;

interface CarLook {
  body: number;
  cabin: number;
  stripe?: number;
  length?: number;
  width?: number;
}

/** A chunky car: fat body, cabin, big wheels, headlights. */
export function carGeometry(look: CarLook): THREE.BufferGeometry {
  const L = look.length ?? 3.6;
  const W = look.width ?? 1.95;
  const parts = [
    box(L, 0.7, W, 0, 0.75, 0, look.body),
    box(L * 0.5, 0.6, W * 0.84, -L * 0.08, 1.4, 0, look.cabin),
    // Windows: a darker band round the cabin.
    box(L * 0.52, 0.32, W * 0.86, -L * 0.08, 1.42, 0, 0x26313f),
    box(0.12, 0.2, 0.42, L / 2, 0.85, W * 0.3, 0xfff2b0),
    box(0.12, 0.2, 0.42, L / 2, 0.85, -W * 0.3, 0xfff2b0),
    box(0.1, 0.2, 0.4, -L / 2, 0.85, W * 0.3, 0xd0302a),
    box(0.1, 0.2, 0.4, -L / 2, 0.85, -W * 0.3, 0xd0302a),
  ];
  if (look.stripe !== undefined) parts.push(box(L * 1.01, 0.22, W * 1.01, 0, 0.82, 0, look.stripe));
  for (const sx of [1, -1])
    for (const sz of [1, -1]) parts.push(painted(new THREE.CylinderGeometry(0.45, 0.45, 0.42, 10).rotateX(Math.PI / 2).translate(sx * L * 0.3, 0.45, sz * (W / 2 - 0.05)), 0x1d1f24));
  return merge(parts);
}

export const PLAYER_CAR = () => carGeometry({ body: 0xff8a1f, cabin: 0xffa54d, stripe: 0x2a2a2a });
export const PATROL_CAR = () => carGeometry({ body: 0xf4f6fa, cabin: 0xf4f6fa, stripe: 0x1f5fd6 });
export const INTERCEPTOR_CAR = () => carGeometry({ body: 0x1b2a4e, cabin: 0x24375f, stripe: 0xe8eef8, length: 3.9 });

/** Armoured police van (chase, 4 stars): long, tall, dark, with a yellow band. Faces +x. */
export function vanGeometry(): THREE.BufferGeometry {
  const L = 4.7, W = 2.2;
  const parts = [
    box(L, 1.55, W, 0, 1.25, 0, 0x2b3038),
    box(L * 1.01, 0.28, W * 1.01, 0, 1.05, 0, 0xffc21a),
    // Windscreen and side windows at the front.
    box(0.1, 0.5, W * 0.8, L / 2, 1.6, 0, 0x26313f),
    box(L * 0.22, 0.4, W * 1.01, L * 0.33, 1.65, 0, 0x26313f),
    box(0.3, 0.5, W * 1.04, L / 2 - 0.1, 0.55, 0, 0x1a1c20),
    box(0.12, 0.2, 0.42, L / 2 + 0.05, 0.9, W * 0.3, 0xfff2b0),
    box(0.12, 0.2, 0.42, L / 2 + 0.05, 0.9, -W * 0.3, 0xfff2b0),
  ];
  for (const sx of [0.32, -0.3])
    for (const sz of [1, -1]) parts.push(painted(new THREE.CylinderGeometry(0.55, 0.55, 0.46, 10).rotateX(Math.PI / 2).translate(sx * L, 0.55, sz * (W / 2 - 0.05)), 0x1d1f24));
  return merge(parts);
}

/** Police helicopter body (rotor drawn apart so it can spin). Faces +x. */
export function heliGeometry(): THREE.BufferGeometry {
  return merge([
    painted(new THREE.SphereGeometry(1.4, 12, 8).scale(1.45, 0.95, 1).translate(0.3, 0, 0), 0x1b2a4e),
    painted(new THREE.SphereGeometry(1.0, 10, 6).scale(1.1, 0.7, 0.9).translate(1.4, 0.15, 0), 0x9fd0ff),
    box(3.6, 0.35, 0.35, -2.6, 0.25, 0, 0x1b2a4e),
    box(0.5, 1.1, 0.12, -4.3, 0.7, 0, 0xe8eef8),
    box(0.12, 0.2, 1.6, -4.3, 0.3, 0, 0xe8eef8),
    box(3.0, 0.12, 0.12, 0.3, -1.3, 0.85, 0x2a2a2a),
    box(3.0, 0.12, 0.12, 0.3, -1.3, -0.85, 0x2a2a2a),
    box(0.12, 0.5, 0.12, 0.9, -1.05, 0.85, 0x2a2a2a),
    box(0.12, 0.5, 0.12, 0.9, -1.05, -0.85, 0x2a2a2a),
    box(0.12, 0.5, 0.12, -0.4, -1.05, 0.85, 0x2a2a2a),
    box(0.12, 0.5, 0.12, -0.4, -1.05, -0.85, 0x2a2a2a),
    box(0.3, 0.4, 0.3, 0.3, 1.2, 0, 0x2a2a2a),
    box(1.6, 0.12, 0.3, 0.6, -0.55, 0, 0xe8eef8),
  ]);
}

/**
 * The police lander (the Moon's helicopter: no air for rotors). Same size and job; a navy and white body on four
 * legs with a thruster underneath. Centred like the helicopter (the view adds the thruster flame).
 */
export function landerGeometry(): THREE.BufferGeometry {
  const legs: THREE.BufferGeometry[] = [];
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    legs.push(box(0.14, 1.5, 0.14, x * 1.35, -0.85, z * 1.1, 0x2a2a2a).rotateX(-z * 0.35).rotateZ(x * 0.35));
    legs.push(box(0.5, 0.08, 0.5, x * 1.75, -1.55, z * 1.45, 0x2a2a2a));
  }
  return merge([
    painted(new THREE.CylinderGeometry(1.5, 1.7, 1.2, 8), 0x1b2a4e),
    painted(new THREE.CylinderGeometry(1.05, 1.5, 0.6, 8).translate(0, 0.9, 0), 0xe8eef8),
    painted(new THREE.SphereGeometry(0.75, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.2, 0), 0x9fd0ff),
    painted(new THREE.CylinderGeometry(0.35, 0.6, 0.6, 8).translate(0, -0.9, 0), 0x3a3d45),
    box(3.4, 0.12, 0.3, 0, 0.1, 0, 0xe8eef8),
    ...legs,
  ]);
}

/** One half of a police light bar (instanced twice: red and blue, flashing in turn). */
export const LIGHT = () => new THREE.BoxGeometry(0.34, 0.2, 0.55);

export function rockGeometry(): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 0);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    p.setXYZ(i, x * 1.35, Math.max(-0.3, y) * 0.95 + 0.3, z * 1.2);
  }
  return painted(g, 0x9a8f86, 0.12);
}

export function treeGeometry(): THREE.BufferGeometry {
  return merge([
    painted(new THREE.CylinderGeometry(0.22, 0.32, 1.8, 6).translate(0, 0.9, 0), 0x7a5232),
    painted(new THREE.IcosahedronGeometry(1.45, 0).scale(1, 0.9, 1).translate(0, 2.6, 0), 0x3e9a3a, 0.15),
    painted(new THREE.IcosahedronGeometry(1.0, 0).translate(0.5, 3.4, 0.2), 0x52b447, 0.15),
  ]);
}

/** A treasure crate: a banded wooden chest heaped with gold bars. */
export function treasureGeometry(): THREE.BufferGeometry {
  const parts = [
    box(2.2, 1.3, 1.6, 0, 0.65, 0, 0x8a5a2b),
    box(2.3, 0.18, 1.7, 0, 0.25, 0, 0x5c3a1a),
    box(2.3, 0.18, 1.7, 0, 1.15, 0, 0x5c3a1a),
    box(0.2, 1.36, 1.66, -0.75, 0.66, 0, 0xd9a520),
    box(0.2, 1.36, 1.66, 0.75, 0.66, 0, 0xd9a520),
  ];
  const bars: [number, number, number][] = [[-0.5, 1.45, -0.35], [0.1, 1.45, -0.35], [0.6, 1.45, -0.35], [-0.5, 1.45, 0.35], [0.1, 1.45, 0.35], [0.6, 1.45, 0.35], [-0.2, 1.75, 0], [0.4, 1.75, 0]];
  for (const [x, y, z] of bars) parts.push(box(0.55, 0.3, 0.6, x, y, z, 0xffd23a));
  return merge(parts);
}

export function bagGeometry(): THREE.BufferGeometry {
  return merge([
    painted(new THREE.IcosahedronGeometry(0.62, 1).scale(1, 0.9, 1).translate(0, 0.6, 0), 0xf3c22b),
    painted(new THREE.CylinderGeometry(0.18, 0.28, 0.3, 6).translate(0, 1.2, 0), 0xd99a12),
    box(0.5, 0.08, 0.08, 0, 1.08, 0, 0x8a5a10),
  ]);
}

/** A wooden crate to smash (smash checkpoints). */
export function crateGeometry(): THREE.BufferGeometry {
  return merge([
    box(1.3, 1.3, 1.3, 0, 0.65, 0, 0xb5813f),
    box(1.34, 0.18, 1.34, 0, 0.2, 0, 0x8a5a26),
    box(1.34, 0.18, 1.34, 0, 1.1, 0, 0x8a5a26),
    box(0.18, 1.34, 1.34, 0, 0.65, 0, 0x8a5a26),
  ]);
}

export function mineGeometry(): THREE.BufferGeometry {
  return merge([
    painted(new THREE.CylinderGeometry(0.55, 0.65, 0.28, 10).translate(0, 0.14, 0), 0x2b2d33),
    painted(new THREE.CylinderGeometry(0.16, 0.16, 0.16, 8).translate(0, 0.34, 0), 0xff3b30),
  ]);
}

/** A spike strip one metre long along x (scaled to the strip's length): yellow and black blocks. */
export function spikeGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const n = 8;
  for (let i = 0; i < n; i++) parts.push(box(1 / n, 0.12, 0.7, -0.5 + (i + 0.5) / n, 0.06, 0, i % 2 ? 0x1c1c1c : 0xffcc00));
  return merge(parts);
}

/** A soft round shadow texture for blob shadows under cars and trees. */
export function blobTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(0,0,0,0.5)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.3)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** Tiling grass: a base green with soft lighter and darker patches and a few dirt spots. */
/** Ground colours for `grassTexture` (a world's: see worlds.ts). */
export interface GroundColours { base: string; light: string; dark: string; spots: string; speck: string }
const GRASS: GroundColours = { base: '#6cc04a', light: 'rgba(128,204,88,0.22)', dark: 'rgba(96,178,66,0.35)', spots: 'rgba(170,150,96,0.3)', speck: 'rgba(70,150,55,0.35)' };

export function grassTexture(col: GroundColours = GRASS): THREE.Texture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.fillStyle = col.base;
  g.fillRect(0, 0, size, size);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const blob = (color: string, n: number, r0: number, r1: number) => {
    g.fillStyle = color;
    for (let i = 0; i < n; i++) {
      const x = rnd() * size, y = rnd() * size, r = r0 + rnd() * (r1 - r0);
      for (const dx of [-size, 0, size])
        for (const dy of [-size, 0, size]) {
          g.beginPath();
          g.ellipse(x + dx, y + dy, r, r * (0.6 + rnd() * 0.4), rnd() * 3, 0, Math.PI * 2);
          g.fill();
        }
    }
  };
  blob(col.dark, 30, 30, 70);
  blob(col.light, 30, 20, 50);
  blob(col.spots, 4, 10, 20);
  blob(col.speck, 120, 1.5, 3);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Power-up colours (also used for their rings, beams and edge arrows). */
export const POWER_COLOUR = { repair: 0x3fe07a, boost: 0x3fa8ff, shield: 0x7af0ff, star: 0xffd23a } as const;

/** Repair: a green kit with a white cross on every side. Centred on y = 0 (it floats and spins). */
export function repairGeometry(): THREE.BufferGeometry {
  return merge([
    box(1.4, 1.0, 1.0, 0, 0, 0, POWER_COLOUR.repair),
    box(0.9, 0.26, 1.04, 0, 0, 0, 0xffffff),
    box(0.26, 0.7, 1.04, 0, 0, 0, 0xffffff),
    box(0.5, 0.14, 0.2, 0, 0.57, 0, 0x1f7a3f),
  ]);
}

/** Boost: a blue turbo canister with a white band and a red cap. */
export function boostGeometry(): THREE.BufferGeometry {
  return merge([
    painted(new THREE.CylinderGeometry(0.5, 0.5, 1.4, 10), POWER_COLOUR.boost),
    painted(new THREE.CylinderGeometry(0.52, 0.52, 0.22, 10).translate(0, 0.1, 0), 0xffffff),
    painted(new THREE.CylinderGeometry(0.22, 0.3, 0.3, 8).translate(0, 0.85, 0), 0xe8463c),
  ]);
}

/** Shield: a glowing cyan gem. */
export function shieldGeometry(): THREE.BufferGeometry {
  return merge([
    painted(new THREE.OctahedronGeometry(0.85, 0).scale(1, 1.25, 1), POWER_COLOUR.shield, 0.15),
    painted(new THREE.TorusGeometry(0.95, 0.09, 6, 20).rotateX(Math.PI / 2), 0xffffff),
  ]);
}

/** Star drop: a gold police star with a red bar across it (one star less). Upright, facing +z. */
export function starGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 0.45 : 1.0;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return merge([
    painted(new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false }).translate(0, 0, -0.15), POWER_COLOUR.star),
    box(1.7, 0.3, 0.42, 0, 0, 0, 0xe8463c),
  ]);
}
