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

    // Floor: a dark grid that fades out, so the room has depth without walls.
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: gridTexture(), transparent: true }));
    floor.position.y = -0.01;
    this.scene.add(floor);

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

  resize(w: number, h: number): void {
    this.camera.aspect = w / h;
    // Fit the car in about the middle third of a landscape screen; a narrow screen moves the camera back.
    const back = Math.max(1, 1.7 / this.camera.aspect);
    this.camera.position.set(0, 5.6 * back, 15.5 * back);
    this.camera.lookAt(0, 0.6, 0);
    // The Select/Buy button and the cards sit below the car: shift the picture up a little.
    this.camera.setViewOffset(w, h, 0, h * 0.03, w, h);
    this.camera.updateProjectionMatrix();
  }

  render(renderer: THREE.WebGLRenderer, dt: number): void {
    this.time += dt;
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

/** A dark floor grid with cyan lines, fading to nothing at the edge. */
function gridTexture(): THREE.Texture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  g.strokeStyle = 'rgba(34, 230, 255, 0.35)';
  g.lineWidth = 2;
  const step = s / 20;
  for (let i = 0; i <= 20; i++) {
    g.beginPath();
    g.moveTo(i * step, 0);
    g.lineTo(i * step, s);
    g.moveTo(0, i * step);
    g.lineTo(s, i * step);
    g.stroke();
  }
  // Fade the grid out towards the edges.
  g.globalCompositeOperation = 'destination-in';
  const fade = g.createRadialGradient(s / 2, s / 2, s * 0.05, s / 2, s / 2, s / 2);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
