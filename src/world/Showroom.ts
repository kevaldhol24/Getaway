import * as THREE from 'three';
import { CARS, type CarId } from '../sim/Tuning';
import { blobTexture } from './models';
import { playerCarGeometry } from './vehicles';

/** Turntable spin when nobody is dragging it (radians a second). */
const SPIN = 0.45;
/** Drag: radians per pixel dragged across the screen. */
const DRAG = 0.012;
/** A dragged turntable coasts and slows by this factor a second. */
const COAST = 0.06;
/** Seconds for a newly picked car to drop onto the turntable. */
const DROP = 0.35;
/**
 * Where the car sits on each garage step: `x` slides the picture (fraction of the screen width; negative moves the car
 * right) and `back` moves the camera away (1 = the base distance). Car: right of middle so the name and stats on the
 * left stay clear, and centred between the prev and next arrows (Keval, 10 Dec 2026: a little smaller, nothing overlapping). Tune-up: far right, smaller still.
 */
const FRAMES = { car: { x: -0.17, y: -0.08, back: 1.02 }, tune: { x: -0.27, y: -0.05, back: 1.2 }, world: { x: -0.1, y: -0.08, back: 1.02 } } as const;
/** How quickly the car slides to a new step's spot (fraction of the way per second, as an ease). */
const SLIDE = 0.002;

/**
 * The garage backdrop (Night Shift, v0.32.0): your car on a grey turntable in a dark charcoal showroom with a pool of
 * light and a slatted back wall, drawn with the game's renderer while the garage is open.
 * Its own small scene, so the world behind isn't drawn at all in the garage.
 */
export class Showroom {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 1, 0.5, 120);
  private turntable = new THREE.Group();
  private car: THREE.Mesh;
  private shadow: THREE.Mesh;
  private ring: THREE.Mesh;
  private carId: CarId | null = null;
  private kit = false;
  private angle = 0.6;
  private spin = SPIN;
  private dragging = false;
  private drop = 0;
  private time = 0;
  private framing: { x: number; y: number; back: number } = { ...FRAMES.car };
  private target: { x: number; y: number; back: number } = FRAMES.car;
  private size = { w: 1, h: 1 };
  /** Car pictures for the garage cards (data URLs), made one a frame by `render`; `onThumb` fires when one is ready. */
  private thumbs = new Map<string, string>();
  private wanted: { id: CarId; kit: boolean }[] = [];
  onThumb: () => void = () => {};

  constructor() {
    this.scene.background = new THREE.Color(0x0e0f11);
    this.scene.fog = new THREE.Fog(0x0e0f11, 22, 48);
    this.scene.add(new THREE.HemisphereLight(0xe4e7ee, 0x1a1b1e, 1.5));
    const key = new THREE.DirectionalLight(0xfff6e8, 1.7);
    key.position.set(-4, 9, 6);
    const fill = new THREE.DirectionalLight(0xdfe6ff, 0.5);
    fill.position.set(6, 3, -4);
    this.scene.add(key, fill);

    // The showroom: a charcoal floor with a soft pool of light under the turntable (painted into its texture, so no
    // real-time spotlight) and a slatted back wall.
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: floorTexture() }));
    floor.position.y = -0.01;
    this.scene.add(floor);
    this.scene.add(backWall());
    // Turntable: a grey disc with a lighter steel edge.
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.5, 0.28, 64), new THREE.MeshLambertMaterial({ color: 0x3a3c41 }));
    disc.position.y = 0.14;
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(3.42, 0.04, 6, 96).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6a6d74 }));
    this.ring.position.y = 0.29;
    this.scene.add(disc, this.ring);

    this.car = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false }));
    this.shadow.position.y = 0.3;
    this.turntable.add(this.car, this.shadow);
    this.turntable.position.y = 0.28;
    this.car.position.y = 0.02;
    this.scene.add(this.turntable);
  }

  /** Shows this car on the turntable (it drops in when it changes). */
  show(id: CarId, kit: boolean): void {
    if (id === this.carId && kit === this.kit) return;
    this.carId = id;
    this.kit = kit;
    const look = CARS[id].look;
    this.car.geometry.dispose();
    this.car.geometry = playerCarGeometry(id, kit);
    this.shadow.scale.set((look.length ?? 3.6) * 1.45, 1, (look.width ?? 1.95) * 1.7);
    this.drop = DROP;
  }

  /** Slides the car to where a garage step wants it (eased in `render`). */
  frame(step: keyof typeof FRAMES): void {
    this.target = FRAMES[step];
  }

  /** Drag the turntable by `dx` screen pixels (a release lets it coast, then it spins on its own again). */
  drag(dx: number, done = false): void {
    this.dragging = !done;
    if (!done) {
      this.angle += dx * DRAG;
      this.spin = dx * DRAG * 60;
    }
  }

  /** A picture of this car (null until it's made; `onThumb` says when). */
  thumb(id: CarId, kit: boolean): string | null {
    const url = this.thumbs.get(`${id}:${kit}`);
    if (url) return url;
    if (!this.wanted.some((w) => w.id === id && w.kit === kit)) this.wanted.push({ id, kit });
    return null;
  }

  resize(w: number, h: number): void {
    this.size = { w, h };
    this.camera.aspect = w / h;
    this.place();
  }

  /** Camera distance and picture offset for the current framing (and a narrow screen moves the camera back). */
  private place(): void {
    const { w, h } = this.size;
    const back = Math.max(1, 1.7 / this.camera.aspect) * this.framing.back;
    this.camera.position.set(0, 5.6 * back, 15.5 * back);
    this.camera.lookAt(0, 0.6, 0);
    // Slide the picture for the step: sideways (room for the text on the left) and down (clear of the top bar).
    this.camera.setViewOffset(w, h, this.framing.x * w, this.framing.y * h, w, h);
    this.camera.updateProjectionMatrix();
  }

  render(renderer: THREE.WebGLRenderer, dt: number): void {
    this.time += dt;
    const next = this.wanted.shift();
    if (next) {
      this.thumbs.set(`${next.id}:${next.kit}`, carPicture(renderer, next.id, next.kit));
      this.onThumb();
    }
    if (!this.dragging) {
      // Ease back to the slow showroom spin after a flick.
      this.spin += (SPIN - this.spin) * (1 - Math.pow(COAST, dt));
      this.angle += this.spin * dt;
    }
    this.turntable.rotation.y = this.angle;
    this.drop = Math.max(0, this.drop - dt);
    const k = this.drop / DROP;
    this.car.position.y = 0.02 + k * k * 2.5;
    const k2 = 1 - Math.pow(SLIDE, dt);
    if (Math.abs(this.framing.x - this.target.x) > 1e-4 || Math.abs(this.framing.back - this.target.back) > 1e-4) {
      this.framing.x += (this.target.x - this.framing.x) * k2;
      this.framing.back += (this.target.back - this.framing.back) * k2;
      this.framing.y += (this.target.y - this.framing.y) * k2;
      this.place();
    }
    renderer.render(this.scene, this.camera);
  }
}

const THUMB = { w: 320, h: 200 };
let thumbRig: { scene: THREE.Scene; camera: THREE.PerspectiveCamera; car: THREE.Mesh; target: THREE.WebGLRenderTarget } | null = null;

/** Renders one car three-quarter on, on a clear background, and returns it as a PNG data URL. */
function carPicture(renderer: THREE.WebGLRenderer, id: CarId, kit: boolean): string {
  if (!thumbRig) {
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xe4e7ee, 0x1a1b1e, 1.6));
    const key = new THREE.DirectionalLight(0xfff6e8, 1.7);
    key.position.set(-4, 8, 6);
    scene.add(key);
    const car = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    car.rotation.y = 0.75;
    scene.add(car);
    const camera = new THREE.PerspectiveCamera(26, THUMB.w / THUMB.h, 0.5, 60);
    camera.position.set(0, 3.1, 7.6);
    camera.lookAt(0, 0.55, 0);
    const target = new THREE.WebGLRenderTarget(THUMB.w, THUMB.h, { samples: 4 });
    target.texture.colorSpace = THREE.SRGBColorSpace;
    thumbRig = { scene, camera, car, target };
  }
  const { scene, camera, car, target } = thumbRig;
  car.geometry.dispose();
  car.geometry = playerCarGeometry(id, kit);
  const clear = renderer.getClearColor(new THREE.Color());
  const alpha = renderer.getClearAlpha();
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(scene, camera);
  const px = new Uint8Array(THUMB.w * THUMB.h * 4);
  renderer.readRenderTargetPixels(target, 0, 0, THUMB.w, THUMB.h, px);
  renderer.setRenderTarget(null);
  renderer.setClearColor(clear, alpha);
  // WebGL rows run bottom up: flip into a canvas.
  const c = document.createElement('canvas');
  c.width = THUMB.w;
  c.height = THUMB.h;
  const g = c.getContext('2d')!;
  const img = g.createImageData(THUMB.w, THUMB.h);
  const row = THUMB.w * 4;
  for (let y = 0; y < THUMB.h; y++) img.data.set(px.subarray((THUMB.h - 1 - y) * row, (THUMB.h - y) * row), y * row);
  g.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

/** Canvas texture helper. */
function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const WALL_Z = -14;

/** The floor: charcoal, lighter in a soft pool under the turntable (it fades out before the wall). */
function floorTexture(): THREE.Texture {
  const s = 1024;
  return canvasTexture(s, s, (g) => {
    g.fillStyle = '#141518';
    g.fillRect(0, 0, s, s);
    const pool = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s * 0.2);
    pool.addColorStop(0, '#4a4c52');
    pool.addColorStop(0.5, '#2c2e33');
    pool.addColorStop(1, 'rgba(20,21,24,0)');
    g.fillStyle = pool;
    g.fillRect(0, 0, s, s);
  });
}

/** The back wall: dark, with a wide slatted shutter behind the car. */
function backWall(): THREE.Group {
  const group = new THREE.Group();
  const W = 60;
  const H = 12;
  const tex = canvasTexture(2048, 410, (g) => {
    const w = 2048;
    const h = 410;
    const m = w / W;
    g.fillStyle = '#121316';
    g.fillRect(0, 0, w, h);
    // Shutter: 18 m wide, 7 m tall, horizontal slats.
    const dx = (W / 2 - 9) * m;
    const dw = 18 * m;
    const dh = 7 * m;
    g.fillStyle = '#17181c';
    g.fillRect(dx, h - dh, dw, dh);
    g.fillStyle = 'rgba(255,255,255,0.045)';
    for (let y = h - dh; y < h; y += 0.42 * m) g.fillRect(dx, y, dw, 2);
  });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex }));
  wall.position.set(0, H / 2, WALL_Z);
  group.add(wall);
  return group;
}
