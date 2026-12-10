import * as THREE from 'three';
import { POWER_COLOUR } from './models';

/**
 * Shield look (v0.34.0, Keval 10 Dec 2026: "the shield bubble we need to redesign"). It was a flat cyan sphere,
 * added on top of the car, so it washed the car out into a pale blob. Now it's an energy dome: clear in the
 * middle so the car reads, bright at the edge (a rim that follows the outline from any camera angle), a faint
 * slowly turning lattice, a band of light sweeping up it, and a ring on the ground. A blocked hit makes it flare and
 * swell for a moment; in its last seconds it flickers out instead of blinking.
 */
const SHIELD_FX = {
  /** Dome size round the car: x length and width factor, height (m). */
  pad: 1.3,
  height: 1.9,
  /** How long a blocked-hit flare lasts (s), and how much it swells. */
  hitTime: 0.35,
  hitSwell: 0.1,
  /** Seconds left when it starts to flicker out. */
  endFrom: 1.5,
};

const VERT = `
varying vec3 vN;
varying vec3 vV;
varying float vY;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  vY = position.y;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
uniform vec3 colour;
uniform float time;
uniform float hit;
uniform float fade;
varying vec3 vN;
varying vec3 vV;
varying float vY;
void main() {
  float rim = 1.0 - abs(dot(normalize(vN), normalize(vV)));
  rim = pow(rim, 2.2);
  // A band of light sweeping up the dome once a second or so.
  float band = smoothstep(0.12, 0.0, abs(fract(time * 0.7) - vY));
  float a = min(0.9, 0.06 + rim * 0.75 + band * 0.18 + hit * (0.2 + rim * 0.5));
  // The rim runs a little lighter than the body.
  gl_FragColor = vec4(mix(colour * 0.75, vec3(1.0), rim * 0.35 + hit * 0.4), a * fade);
}`;

export class ShieldFx {
  readonly group = new THREE.Group();
  private dome: THREE.Mesh;
  private domeMat: THREE.ShaderMaterial;
  private lattice: THREE.LineSegments;
  /** Scaled to the car; the lattice turns inside it so it keeps the dome's shape. */
  private shell = new THREE.Group();
  private latticeMat: THREE.LineBasicMaterial;
  private ring: THREE.Mesh;
  private ringMat: THREE.MeshBasicMaterial;
  private hit = 0;
  private time = 0;

  constructor() {
    const colour = new THREE.Color(POWER_COLOUR.shield);
    // A dome: the top half of a sphere, radius 1 (scaled to the car each frame).
    const domeGeo = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    this.domeMat = new THREE.ShaderMaterial({
      uniforms: { colour: { value: colour }, time: { value: 0 }, hit: { value: 0 }, fade: { value: 1 } },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      // Normal blending keeps it cyan on bright ground (added light went white on grass and snow).
    });
    this.dome = new THREE.Mesh(domeGeo, this.domeMat);
    this.dome.renderOrder = 3;
    // A faint lattice: the edges of a low-poly ball, top half only (the ground hides the rest).
    const ball = new THREE.IcosahedronGeometry(1.01, 1);
    this.latticeMat = new THREE.LineBasicMaterial({ color: colour, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending });
    this.lattice = new THREE.LineSegments(new THREE.EdgesGeometry(ball), this.latticeMat);
    this.lattice.renderOrder = 3;
    // The ring on the ground where the dome meets it.
    this.ringMat = new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 48).rotateX(-Math.PI / 2), this.ringMat);
    this.shell.add(this.lattice);
    this.group.add(this.dome, this.shell, this.ring);
    this.group.visible = false;
  }

  /** A hit the shield blocked: flare and swell. */
  flare(): void {
    this.hit = SHIELD_FX.hitTime;
  }

  /** `left` = shield seconds left (0 = off); `length` and `width` of the car; dt in seconds. */
  update(x: number, y: number, z: number, heading: number, length: number, width: number, left: number, dt: number): void {
    this.time += dt;
    this.hit = Math.max(0, this.hit - dt);
    if (left <= 0) {
      this.group.visible = false;
      return;
    }
    // Last seconds: a flicker that gets sparser, not a hard blink.
    let fade = 1;
    if (left < SHIELD_FX.endFrom) {
      const k = left / SHIELD_FX.endFrom;
      fade = Math.sin(this.time * (30 - 14 * k)) > 0.2 - 0.6 * k ? 0.9 : 0.15;
    }
    const h = this.hit / SHIELD_FX.hitTime;
    const swell = 1 + SHIELD_FX.hitSwell * Math.sin(h * Math.PI);
    const rx = (length / 2) * SHIELD_FX.pad * swell;
    const rz = (Math.max(width, length * 0.62) / 2) * SHIELD_FX.pad * swell;
    this.group.visible = true;
    this.group.position.set(x, y, z);
    this.group.rotation.y = -heading;
    this.dome.scale.set(rx, SHIELD_FX.height * swell, rz);
    this.shell.scale.set(rx, SHIELD_FX.height * swell, rz);
    this.lattice.rotation.y = this.time * 0.6;
    this.ring.scale.set(rx, 1, rz);
    this.ring.position.y = 0.05;
    this.domeMat.uniforms.time.value = this.time;
    this.domeMat.uniforms.hit.value = h;
    this.domeMat.uniforms.fade.value = fade;
    this.latticeMat.opacity = (0.32 + h * 0.5) * fade;
    this.ringMat.opacity = (0.6 + h * 0.4) * fade;
  }
}
