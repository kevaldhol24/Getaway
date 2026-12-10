import * as THREE from 'three';

/**
 * Car trails (v0.33.0, Keval 10 Dec 2026): drift smoke from the rear wheels in a slide, and a turbo flame from the
 * exhaust. They came back after v0.30.1 took out the old box puffs: those were 400 lit cubes that dropped the frame
 * rate. These are soft round sprites, flat and unlit, drawn in one call per kind from a fixed buffer (nothing is
 * allocated while driving), and they always face the camera so they never read as boxes.
 */

/** Soft round puffs. `max` = most alive at once; `rate` = puffs a second at full effect; `size` = start radius (m), growing by `grow` x over its life. */
export const TRAILS = {
  smoke: { max: 160, rate: 40, life: 1.0, size: 1.0, grow: 1.6, alpha: 0.75 },
  flame: { max: 80, rate: 70, life: 0.26, size: 0.6, grow: 0.2, alpha: 1 },
  /** How sideways the car must slide (radians between nose and travel) before it smokes, and when smoke is fullest. */
  slipFrom: 0.32,
  slipFull: 0.75,
  /** Only above this speed (m/s). */
  speedFrom: 6,
};

/** A white disc that fades out from the middle, used as the sprite's alpha. */
function softDisc(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.85)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const VERT = `
attribute vec3 aPos;
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;
varying vec2 vUv;
varying float vAlpha;
varying vec3 vColor;
void main() {
  vUv = uv;
  vAlpha = aAlpha;
  vColor = aColor;
  // Billboard: offset the corner in view space so the quad always faces the camera.
  vec4 mv = modelViewMatrix * vec4(aPos, 1.0);
  mv.xy += position.xy * aSize * 2.0; // aSize = radius (the quad is 1 x 1)
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
uniform sampler2D map;
varying vec2 vUv;
varying float vAlpha;
varying vec3 vColor;
void main() {
  float a = texture2D(map, vUv).a * vAlpha;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor, a);
}`;

/** One kind of puff: a fixed ring buffer of particles drawn as one instanced quad mesh. */
class Puffs {
  readonly mesh: THREE.Mesh;
  private x: Float32Array; private y: Float32Array; private z: Float32Array;
  private vx: Float32Array; private vy: Float32Array; private vz: Float32Array;
  private age: Float32Array; private col: Float32Array;
  private next = 0;
  private aPos: THREE.InstancedBufferAttribute;
  private aSize: THREE.InstancedBufferAttribute;
  private aAlpha: THREE.InstancedBufferAttribute;
  private aColor: THREE.InstancedBufferAttribute;
  private geo: THREE.InstancedBufferGeometry;

  constructor(private cfg: { max: number; life: number; size: number; grow: number; alpha: number }, additive: boolean, map: THREE.Texture) {
    const n = cfg.max;
    this.x = new Float32Array(n); this.y = new Float32Array(n); this.z = new Float32Array(n);
    this.vx = new Float32Array(n); this.vy = new Float32Array(n); this.vz = new Float32Array(n);
    this.age = new Float32Array(n).fill(1e9);
    this.col = new Float32Array(n * 3);
    const quad = new THREE.PlaneGeometry(1, 1);
    this.geo = new THREE.InstancedBufferGeometry();
    this.geo.index = quad.index;
    this.geo.setAttribute('position', quad.getAttribute('position'));
    this.geo.setAttribute('uv', quad.getAttribute('uv'));
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aSize = new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage);
    this.aAlpha = new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage);
    this.aColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('aPos', this.aPos);
    this.geo.setAttribute('aSize', this.aSize);
    this.geo.setAttribute('aAlpha', this.aAlpha);
    this.geo.setAttribute('aColor', this.aColor);
    this.geo.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: map } },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, c: THREE.Color): void {
    const i = this.next;
    this.next = (this.next + 1) % this.cfg.max;
    this.x[i] = x; this.y[i] = y; this.z[i] = z;
    this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
    this.age[i] = 0;
    this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b;
  }

  clear(): void {
    this.age.fill(1e9);
    this.geo.instanceCount = 0;
  }

  /** Moves every live puff and packs them into the buffers (swell, then fade). */
  update(dt: number): void {
    const { life, size, grow, alpha } = this.cfg;
    const drag = Math.max(0, 1 - 2.5 * dt);
    const P = this.aPos.array as Float32Array, S = this.aSize.array as Float32Array;
    const A = this.aAlpha.array as Float32Array, C = this.aColor.array as Float32Array;
    let n = 0;
    for (let i = 0; i < this.cfg.max; i++) {
      if (this.age[i] >= life) continue;
      this.age[i] += dt;
      const t = Math.min(1, this.age[i] / life);
      this.vx[i] *= drag; this.vy[i] *= drag; this.vz[i] *= drag;
      this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt; this.z[i] += this.vz[i] * dt;
      P[n * 3] = this.x[i]; P[n * 3 + 1] = this.y[i]; P[n * 3 + 2] = this.z[i];
      S[n] = size * (1 + grow * t);
      // Quick fade in, long fade out.
      A[n] = alpha * Math.min(1, t / 0.1) * (1 - t);
      C[n * 3] = this.col[i * 3]; C[n * 3 + 1] = this.col[i * 3 + 1]; C[n * 3 + 2] = this.col[i * 3 + 2];
      n++;
    }
    this.geo.instanceCount = n;
    for (const a of [this.aPos, this.aSize, this.aAlpha, this.aColor]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize);
      a.needsUpdate = true;
    }
  }
}

/** A car the trails read (your car, or a chasing police car). */
interface TrailCar { x: number; z: number; heading: number; vx: number; vz: number }

const FLAME = [new THREE.Color(0xffe066), new THREE.Color(0xffa62b), new THREE.Color(0xff6a1f)];

export class Trails {
  private smoke: Puffs;
  private flame: Puffs;
  private smokeColour = new THREE.Color(0xe8e2d4);
  private smokeTimer = 0;
  private flameTimer = 0;

  constructor(scene: THREE.Scene) {
    const map = softDisc();
    this.smoke = new Puffs(TRAILS.smoke, false, map);
    this.flame = new Puffs(TRAILS.flame, true, map);
    scene.add(this.smoke.mesh, this.flame.mesh);
  }

  /** Smoke takes a pale tint of the world's dust (grey-white on grass, sandy in the desert, white on snow). */
  setDust(hex: number): void {
    this.smokeColour.setHex(hex).lerp(new THREE.Color(0xffffff), 0.6);
  }

  clear(): void {
    this.smoke.clear();
    this.flame.clear();
  }

  /**
   * One frame: smoke from the rear wheels while `car` slides, flame from the exhaust while `turbo`.
   * `scale` < 1 thins them out (low graphics).
   */
  update(car: TrailCar, turbo: boolean, onGround: boolean, dt: number, scale: number): void {
    if (dt > 0 && onGround) {
      const speed = Math.hypot(car.vx, car.vz);
      const fx = Math.cos(car.heading), fz = Math.sin(car.heading);
      if (speed > TRAILS.speedFrom) {
        const travel = Math.atan2(car.vz, car.vx);
        const slip = Math.abs(Math.atan2(Math.sin(travel - car.heading), Math.cos(travel - car.heading)));
        const k = Math.min(1, (slip - TRAILS.slipFrom) / (TRAILS.slipFull - TRAILS.slipFrom));
        if (k > 0) {
          this.smokeTimer -= dt * TRAILS.smoke.rate * k * scale;
          while (this.smokeTimer < 0) {
            this.smokeTimer += 1;
            const side = Math.random() < 0.5 ? -0.85 : 0.85;
            const j = () => (Math.random() - 0.5) * 1.6;
            this.smoke.emit(car.x - fx * 1.2 - fz * side, 0.35, car.z - fz * 1.2 + fx * side, -car.vx * 0.12 + j(), 0.9 + Math.random() * 0.6, -car.vz * 0.12 + j(), this.smokeColour);
          }
        }
      }
      if (turbo) {
        this.flameTimer -= dt * TRAILS.flame.rate * scale;
        while (this.flameTimer < 0) {
          this.flameTimer += 1;
          const j = () => (Math.random() - 0.5) * 1.2;
          this.flame.emit(car.x - fx * 2.0, 0.45, car.z - fz * 2.0, car.vx * 0.8 - fx * 7 + j(), 0.3, car.vz * 0.8 - fz * 7 + j(), FLAME[Math.floor(Math.random() * FLAME.length)]);
        }
      }
    }
    this.smoke.update(dt);
    this.flame.update(dt);
  }
}
