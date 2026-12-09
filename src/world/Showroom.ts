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
 * The garage backdrop (UI step 2): your car on a neon turntable in a dark garage, drawn with the game's renderer
 * while the garage is open. Its own small scene, so the world behind isn't drawn at all in the garage.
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
  /** Car pictures for the garage cards (data URLs), made one a frame by `render`; `onThumb` fires when one is ready. */
  private thumbs = new Map<string, string>();
  private wanted: { id: CarId; kit: boolean }[] = [];
  onThumb: () => void = () => {};

  constructor() {
    this.scene.background = new THREE.Color(0x0a0720);
    this.scene.fog = new THREE.Fog(0x0a0720, 18, 46);
    this.scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a1a4a, 1.5));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(-4, 8, 6);
    // Neon rim lights: cyan from the left, pink from the right, like the UI.
    const cyan = new THREE.PointLight(0x22e6ff, 40, 16, 1.6);
    cyan.position.set(-5, 2.5, -1);
    const pink = new THREE.PointLight(0xff2bd6, 40, 16, 1.6);
    pink.position.set(5, 2.5, -1);
    this.scene.add(key, cyan, pink);

    // The garage (Keval, 9 Dec 2026: no grid): a polished dark floor with a pool of light under the turntable, and a
    // back wall with a roller door between neon tubes whose glow streaks across the floor.
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: floorTexture() }));
    floor.position.y = -0.01;
    this.scene.add(floor);
    this.scene.add(backWall());
    // Turntable: a dark disc with a glowing cyan edge and a faint pink halo on the floor.
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.5, 0.28, 48), new THREE.MeshLambertMaterial({ color: 0x1a1438 }));
    disc.position.y = 0.14;
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.06, 8, 64).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x22e6ff }));
    this.ring.position.y = 0.29;
    const halo = new THREE.Mesh(new THREE.RingGeometry(3.6, 4.6, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff2bd6, transparent: true, opacity: 0.22, depthWrite: false }));
    halo.position.y = 0.01;
    this.scene.add(disc, this.ring, halo);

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
    this.camera.aspect = w / h;
    // Fit the car in about the middle third of a landscape screen; a narrow screen moves the camera back.
    const back = Math.max(1, 1.7 / this.camera.aspect);
    this.camera.position.set(0, 5.6 * back, 15.5 * back);
    this.camera.lookAt(0, 0.6, 0);
    // The Select/Buy button and the cards sit below the car: shift the picture up a little.
    this.camera.setViewOffset(w, h, 0, h * 0.07, w, h);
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
    (this.ring.material as THREE.MeshBasicMaterial).color.setHSL(0.52 + Math.sin(this.time * 1.5) * 0.02, 1, 0.55 + Math.sin(this.time * 3) * 0.05);
    renderer.render(this.scene, this.camera);
  }
}

const THUMB = { w: 320, h: 200 };
let thumbRig: { scene: THREE.Scene; camera: THREE.PerspectiveCamera; car: THREE.Mesh; target: THREE.WebGLRenderTarget } | null = null;

/** Renders one car three-quarter on, on a clear background, and returns it as a PNG data URL. */
function carPicture(renderer: THREE.WebGLRenderer, id: CarId, kit: boolean): string {
  if (!thumbRig) {
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a1a4a, 1.6));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(-4, 8, 6);
    const cyan = new THREE.PointLight(0x22e6ff, 30, 14, 1.6);
    cyan.position.set(-4, 2, -2);
    const pink = new THREE.PointLight(0xff2bd6, 30, 14, 1.6);
    pink.position.set(4, 2, -2);
    scene.add(key, cyan, pink);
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

/** Wall neon: where the tubes stand (x in m) and their colours. */
const TUBES: [number, number][] = [[-9.5, 0x22e6ff], [9.5, 0xff2bd6]];
const WALL_Z = -14;

/** The polished floor: lighter under the turntable, darker away, with the wall tubes' glow streaking towards us. */
function floorTexture(): THREE.Texture {
  const s = 1024;
  return canvasTexture(s, s, (g) => {
    g.fillStyle = '#07051a';
    g.fillRect(0, 0, s, s);
    const pool = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s * 0.34);
    pool.addColorStop(0, '#2a2156');
    pool.addColorStop(0.45, '#17123a');
    pool.addColorStop(1, 'rgba(7,5,26,0)');
    g.fillStyle = pool;
    g.fillRect(0, 0, s, s);
    // Reflections of the wall tubes: soft vertical streaks from the wall (top of the texture) towards the camera.
    const px = s / 80;
    for (const [x, col] of TUBES) {
      const cx = s / 2 + x * px;
      const top = s / 2 + WALL_Z * px;
      const hex = `#${col.toString(16).padStart(6, '0')}`;
      const streak = g.createLinearGradient(0, top, 0, top + 16 * px);
      streak.addColorStop(0, hex + '88');
      streak.addColorStop(1, hex + '00');
      g.fillStyle = streak;
      g.fillRect(cx - 0.9 * px, top, 1.8 * px, 16 * px);
    }
  });
}

/** The back wall: dark panels, a ribbed roller door in the middle with a light strip over it, two neon tubes. */
function backWall(): THREE.Group {
  const group = new THREE.Group();
  const W = 60;
  const H = 12;
  const tex = canvasTexture(2048, 410, (g) => {
    const w = 2048;
    const h = 410;
    const m = w / W;
    g.fillStyle = '#100c26';
    g.fillRect(0, 0, w, h);
    // Wall panels.
    g.strokeStyle = 'rgba(255,255,255,0.05)';
    g.lineWidth = 3;
    for (let x = 0; x < W; x += 4) g.strokeRect(x * m, 0, 4 * m, h);
    // Roller door: 14 m wide, 6 m tall, ribbed.
    const dx = (W / 2 - 7) * m;
    const dw = 14 * m;
    const dh = 6 * m;
    const door = g.createLinearGradient(0, h - dh, 0, h);
    door.addColorStop(0, '#2a2450');
    door.addColorStop(1, '#171230');
    g.fillStyle = door;
    g.fillRect(dx, h - dh, dw, dh);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    for (let y = h - dh; y < h; y += 0.4 * m) g.fillRect(dx, y, dw, 3);
    // Light strip over the door.
    g.fillStyle = '#bff6ff';
    g.shadowColor = '#22e6ff';
    g.shadowBlur = 30;
    g.fillRect(dx, h - dh - 0.35 * m, dw, 0.15 * m);
    g.shadowBlur = 0;
  });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex }));
  wall.position.set(0, H / 2, WALL_Z);
  group.add(wall);
  // Neon tubes: bright cores with a soft wide glow behind.
  for (const [x, col] of TUBES) {
    const tube = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.5, 0.22), new THREE.MeshBasicMaterial({ color: col, fog: false }));
    tube.position.set(x, 3.4, WALL_Z + 0.2);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 7), new THREE.MeshBasicMaterial({ map: glowTexture(), color: col, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    glow.position.set(x, 3.4, WALL_Z + 0.1);
    group.add(glow, tube);
  }
  return group;
}

let glowTex: THREE.Texture | null = null;
/** A soft white blob, tinted by the material colour. */
function glowTexture(): THREE.Texture {
  return (glowTex ??= canvasTexture(64, 128, (g) => {
    const r = g.createRadialGradient(32, 64, 0, 32, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.setTransform(1, 0, 0, 2, 0, -64);
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 128);
  }));
}
