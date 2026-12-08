import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Kenney Car Kit models (CC0, public/models/car-kit, credited in public/CREDITS.txt), turned into the same kind of
 * geometry as the code-made models: one merged mesh per model, colours baked into the vertices (sampled from the
 * kit's palette texture, so no texture at draw time and instancing keeps working), facing +x, wheels on y = 0.
 * The body colour can be repainted per car so ours don't look like every other game's Kenney cars.
 */

export const KENNEY_MODELS = [
  'sedan', 'sedan-sports', 'hatchback-sports', 'race-future', 'suv-luxury', 'police', 'van',
  'box', 'cone', 'debris-door', 'debris-bumper', 'debris-tire', 'debris-plate-a', 'debris-spoiler-a',
] as const;
export type KenneyModel = (typeof KENNEY_MODELS)[number];

const DIR = './models/car-kit/';
const raw = new Map<KenneyModel, THREE.BufferGeometry>();

/** Loads every model once at start-up. Never throws: on failure the game keeps its code-made models. */
export async function loadKenney(): Promise<boolean> {
  try {
    const loader = new GLTFLoader();
    const palette = await loadPalette(`${DIR}Textures/colormap.png`);
    await Promise.all(KENNEY_MODELS.map(async (name) => {
      const gltf = await loader.loadAsync(`${DIR}${name}.glb`);
      raw.set(name, bake(gltf.scene, palette));
    }));
    return true;
  } catch (e) {
    console.warn('Kenney models not loaded, using the built-in ones', e);
    raw.clear();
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
export function kenneyScaled(name: KenneyModel, k: number): THREE.BufferGeometry | null {
  const src = raw.get(name);
  return src ? src.clone().scale(k, k, k) : null;
}

/** Merges a glTF scene into one geometry: node transforms baked, turned to face +x, vertex colours from the palette. */
function bake(scene: THREE.Object3D, palette: ImageData): THREE.BufferGeometry {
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
    for (let i = 0; i < n; i++) {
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
  // Kenney vehicles face +z; ours face +x. Sit the wheels on the ground.
  const merged = mergeGeometries(parts)!.rotateY(Math.PI / 2);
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
