import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WORLD_MODELS } from './worlds';

/** A face counts as "looking up" (gets snow) when its normal's height is above this. */
const SNOW_UP = 0.6;

/**
 * Kenney Car Kit models (CC0, public/models/car-kit, credited in public/CREDITS.txt), turned into the same kind of
 * geometry as the code-made models: one merged mesh per model, colours baked into the vertices (sampled from the
 * kit's palette texture, so no texture at draw time and instancing keeps working), facing +x, wheels on y = 0.
 * The body colour can be repainted per car so ours don't look like every other game's Kenney cars.
 */

export const KENNEY_MODELS = [
  'sedan', 'sedan-sports', 'hatchback-sports', 'race-future', 'suv-luxury', 'police', 'van', 'taxi', 'truck', 'delivery', 'race',
  'box', 'cone', 'debris-door', 'debris-bumper', 'debris-tire', 'debris-plate-a', 'debris-spoiler-a',
] as const;
/** Nature Kit (public/models/nature-kit): every world's trees, stones and plants (lists in worlds.ts). */
export type NatureModel = string;
export type KenneyModel = (typeof KENNEY_MODELS)[number];

const DIR = './models/car-kit/';
const NATURE_DIR = './models/nature-kit/';
/**
 * The Nature Kit's own colours are teal and orange; ours are greener and earthier to sit on the game's grass
 * (by material name; anything not listed keeps the kit's colour).
 */
const NATURE_PAINT: Record<string, number> = {
  leafsGreen: 0x4cae3e, leafsDark: 0x2f8f4a, grass: 0x52a83a, woodBark: 0x7a5232, woodBarkDark: 0x5e3f28,
  stone: 0xaaa59d, stoneDark: 0x8b867f, dirt: 0x9b7653, dirtDark: 0x7d5c3f,
};
const raw = new Map<KenneyModel, THREE.BufferGeometry>();
/** Nature Kit scenes as loaded: baked per world (its own repaint) on first use, then cached. */
const natureScenes = new Map<NatureModel, THREE.Object3D>();
const natureBaked = new Map<string, THREE.BufferGeometry>();
let palette: ImageData | null = null;

/** Loads every model once at start-up. Never throws: on failure the game keeps its code-made models. */
export async function loadKenney(progress: (done: number) => void = () => {}): Promise<boolean> {
  try {
    const loader = new GLTFLoader();
    const pal = (palette = await loadPalette(`${DIR}Textures/colormap.png`));
    const total = KENNEY_MODELS.length + WORLD_MODELS.length;
    let done = 0;
    const tick = () => progress(++done / total);
    await Promise.all([
      ...KENNEY_MODELS.map(async (name) => raw.set(name, bake((await loader.loadAsync(`${DIR}${name}.glb`)).scene, pal, true)) && tick()),
      ...WORLD_MODELS.map(async (name) => natureScenes.set(name, (await loader.loadAsync(`${NATURE_DIR}${name}.glb`)).scene) && tick()),
    ]);
    return true;
  } catch (e) {
    console.warn('Kenney models not loaded, using the built-in ones', e);
    raw.clear();
    natureScenes.clear();
    return false;
  }
}

export const kenneyReady = () => raw.size > 0;

/** What to repaint: the car's main colour (its most common strong colour) or its white panels (police cars). */
export interface Paint {
  body?: number;
  white?: number;
}

/**
 * A model scaled to `length` metres nose to tail (cars) and repainted. Returns null if the models aren't loaded.
 * Each call makes a new geometry (the caller owns it).
 */
export function kenney(name: KenneyModel, length: number, paint: Paint = {}): THREE.BufferGeometry | null {
  const src = raw.get(name);
  if (!src) return null;
  const g = src.clone();
  g.computeBoundingBox();
  const size = g.boundingBox!.max.x - g.boundingBox!.min.x;
  g.scale(length / size, length / size, length / size);
  if (paint.body !== undefined || paint.white !== undefined) repaint(g, paint);
  return g;
}

/** A model at the kit's own proportions times `k` (the cars are ~1.4x: 2.55 kit units to 3.6 m). Null if not loaded. */
export function kenneyScaled(name: KenneyModel, k: number, ky = k): THREE.BufferGeometry | null {
  const src = raw.get(name);
  return src ? src.clone().scale(k, ky, k) : null;
}

/**
 * A Nature Kit model painted for a world (`paint` by material name over NATURE_PAINT; `snowTop` whitens faces that
 * look up), at the kit's proportions times `k`. Null if not loaded. The caller owns the returned geometry.
 */
export function natureModel(name: NatureModel, worldKey: string, paint: Record<string, number>, snowTop: number | undefined, k: number, ky = k): THREE.BufferGeometry | null {
  const scene = natureScenes.get(name);
  if (!scene || !palette) return null;
  const key = `${worldKey}|${name}`;
  let g = natureBaked.get(key);
  if (!g) natureBaked.set(key, (g = bake(scene, palette, false, { ...NATURE_PAINT, ...paint }, snowTop)));
  return g.clone().scale(k, ky, k);
}

/**
 * Merges a glTF scene into one geometry: node transforms baked, vertex colours from the palette texture (Car Kit) or
 * the material colour (Nature Kit, repainted by NATURE_PAINT). Vehicles (`vehicle`) are turned from +z to face +x.
 */
function bake(scene: THREE.Object3D, palette: ImageData, vehicle: boolean, paint = NATURE_PAINT, snowTop?: number): THREE.BufferGeometry {
  const snow = snowTop === undefined ? null : new THREE.Color(snowTop);
  scene.updateMatrixWorld(true);
  const parts: THREE.BufferGeometry[] = [];
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    let g = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    if (g.index) g = g.toNonIndexed();
    const uv = g.getAttribute('uv');
    const n = g.getAttribute('position').count;
    const colors = new Float32Array(n * 3);
    const c = new THREE.Color();
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (!mat.map || !uv) {
      // One colour for the whole part: the material's (repainted for the Nature Kit).
      const own = paint[mat.name];
      if (own !== undefined) c.setHex(own);
      else c.copy(mat.color);
      const normal = g.getAttribute('normal');
      // Snow worlds: faces that look up are white (snow lying on leaves and rocks); the rest keeps its colour.
      for (let i = 0; i < n; i++) {
        const top = snow && normal.getY(i) > SNOW_UP;
        colors.set(top ? [snow.r, snow.g, snow.b] : [c.r, c.g, c.b], i * 3);
      }
    } else for (let i = 0; i < n; i++) {
      // The palette is flat swatches: the colour at the vertex's UV is the face's colour.
      const px = Math.min(palette.width - 1, Math.max(0, Math.floor(uv.getX(i) * palette.width)));
      const py = Math.min(palette.height - 1, Math.max(0, Math.floor(uv.getY(i) * palette.height)));
      const k = (py * palette.width + px) * 4;
      c.setRGB(palette.data[k] / 255, palette.data[k + 1] / 255, palette.data[k + 2] / 255, THREE.SRGBColorSpace);
      colors.set([c.r, c.g, c.b], i * 3);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', g.getAttribute('position'));
    out.setAttribute('normal', g.getAttribute('normal'));
    out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(out);
  });
  // Kenney vehicles face +z; ours face +x. Sit everything on the ground.
  const merged = mergeGeometries(parts)!;
  if (vehicle) merged.rotateY(Math.PI / 2);
  merged.computeBoundingBox();
  merged.translate(0, -merged.boundingBox!.min.y, 0);
  return merged;
}

/** Repaints vertices: the dominant saturated hue becomes `body`, near-white becomes `white` (shading kept). */
function repaint(g: THREE.BufferGeometry, paint: Paint): void {
  const col = g.getAttribute('color') as THREE.BufferAttribute;
  const hsl = { h: 0, s: 0, l: 0 };
  const c = new THREE.Color();
  // Find the body hue: the most common hue (in 24 bins) among strongly coloured vertices.
  const bins = new Array(24).fill(0);
  for (let i = 0; i < col.count; i++) {
    c.fromBufferAttribute(col, i).getHSL(hsl);
    if (hsl.s > 0.35 && hsl.l > 0.15 && hsl.l < 0.85) bins[Math.floor(hsl.h * 24) % 24]++;
  }
  const bodyBin = bins.indexOf(Math.max(...bins));
  const body = paint.body !== undefined ? new THREE.Color(paint.body).getHSL({ h: 0, s: 0, l: 0 }) : null;
  const white = paint.white !== undefined ? new THREE.Color(paint.white).getHSL({ h: 0, s: 0, l: 0 }) : null;
  for (let i = 0; i < col.count; i++) {
    c.fromBufferAttribute(col, i).getHSL(hsl);
    const bin = Math.floor(hsl.h * 24) % 24;
    const near = Math.min(Math.abs(bin - bodyBin), 24 - Math.abs(bin - bodyBin)) <= 1;
    if (body && hsl.s > 0.35 && near) c.setHSL(body.h, body.s, body.l * (hsl.l / 0.5));
    else if (white && hsl.s < 0.12 && hsl.l > 0.75) c.setHSL(white.h, white.s, white.l * (hsl.l / 0.9));
    else continue;
    col.setXYZ(i, c.r, c.g, c.b);
  }
  col.needsUpdate = true;
}

function loadPalette(url: string): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = img.width;
      cv.height = img.height;
      const g = cv.getContext('2d')!;
      g.drawImage(img, 0, 0);
      resolve(g.getImageData(0, 0, img.width, img.height));
    };
    img.onerror = reject;
    img.src = url;
  });
}

/**
 * Junkyard scrap from the Car Kit, for worlds.ts names that start with `junk:`. At scale 1 a pile fills a rock's hit
 * circle (1.4 m) and a tyre stack a tree's (1.1 m), like the Nature Kit models do. Crushed, stacked cars in faded
 * paint, then dulled towards rust. Null if the models aren't loaded. The caller owns the returned geometry.
 */
const JUNK: Record<string, { car: KenneyModel; paint: number; turn: number }[]> = {
  pileA: [{ car: 'sedan', paint: 0x8a4a3a, turn: 0.2 }, { car: 'van', paint: 0x5a6a7a, turn: -0.5 }, { car: 'taxi', paint: 0x7a7a5a, turn: 0.9 }],
  pileB: [{ car: 'truck', paint: 0x6a7a4a, turn: 0 }, { car: 'sedan-sports', paint: 0x9a7a3a, turn: 0.7 }, { car: 'hatchback-sports', paint: 0x4a5a8a, turn: -0.3 }],
  pileC: [{ car: 'suv-luxury', paint: 0x7a3a3a, turn: -0.2 }, { car: 'taxi', paint: 0x9a8a4a, turn: 0.4 }, { car: 'sedan-sports', paint: 0x5a5a7a, turn: -0.8 }],
  pileD: [{ car: 'delivery', paint: 0x6a6a6a, turn: 0.1 }, { car: 'sedan', paint: 0x4a6a6a, turn: -0.6 }, { car: 'van', paint: 0x8a5a3a, turn: 0.3 }],
};
/** A crushed car's length (m) and how much of its height is left. */
const CRUSH = { length: 3.3, height: 0.6 };
const RUST = new THREE.Color(0x7a4a2a);

export function junkModel(name: string): THREE.BufferGeometry | null {
  if (!kenneyReady()) return null;
  const parts: THREE.BufferGeometry[] = [];
  if (name === 'tyres') {
    // Two stacks of old tyres side by side.
    for (const [ox, oz, n] of [[-0.45, -0.3, 5], [0.55, 0.15, 4], [-0.1, 0.65, 3]] as const) {
      for (let i = 0; i < n; i++) {
        const t = flatTyre(1.05);
        if (!t) return null;
        t.computeBoundingBox();
        const h = t.boundingBox!.max.y - t.boundingBox!.min.y;
        parts.push(t.rotateY(i * 0.9).translate(ox, i * h * 0.95, oz));
      }
    }
  } else {
    const list = JUNK[name] ?? JUNK.pileA;
    let y = 0;
    list.forEach((p, i) => {
      const g = kenney(p.car, CRUSH.length - i * 0.25, { body: p.paint });
      if (!g) return;
      g.scale(1, CRUSH.height, 1).rotateY(p.turn).translate(i * 0.15, y, -i * 0.1);
      g.computeBoundingBox();
      y = g.boundingBox!.max.y - 0.05;
      parts.push(g);
    });
  }
  if (!parts.length) return null;
  const merged = mergeGeometries(parts)!;
  // Dull every colour towards grey and rust: scrap, not cars for sale.
  const col = merged.getAttribute('color') as THREE.BufferAttribute;
  const c = new THREE.Color();
  for (let i = 0; i < col.count; i++) {
    c.fromBufferAttribute(col, i);
    const grey = (c.r + c.g + c.b) / 3;
    c.setRGB(grey, grey, grey).lerp(new THREE.Color().fromBufferAttribute(col, i), 0.45).lerp(RUST, 0.18).multiplyScalar(0.85);
    col.setXYZ(i, c.r, c.g, c.b);
  }
  col.needsUpdate = true;
  return merged;
}

/** The kit's tyre lying flat, `size` m across. */
function flatTyre(size: number): THREE.BufferGeometry | null {
  const src = raw.get('debris-tire');
  if (!src) return null;
  const g = src.clone();
  g.computeBoundingBox();
  const b = g.boundingBox!;
  const dx = b.max.x - b.min.x, dy = b.max.y - b.min.y, dz = b.max.z - b.min.z;
  // Lay it down: its thinnest side becomes its height.
  if (dx < dy && dx <= dz) g.rotateZ(Math.PI / 2);
  else if (dz < dy && dz < dx) g.rotateX(Math.PI / 2);
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  const across = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z);
  g.translate(-(bb.max.x + bb.min.x) / 2, -bb.min.y, -(bb.max.z + bb.min.z) / 2);
  return g.scale(size / across, size / across, size / across);
}
