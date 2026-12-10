import * as THREE from 'three';
import type { Run } from '../sim/state';
import { CAR, CARS, CHASE, HELI, WORLDS, type CarId } from '../sim/Tuning';
import { LakeMesh } from './lakeMesh';

/** How deep (m) your car sinks while drowning. */
const SINK_DEPTH = 1.8;
import type { Settings } from '../core/Settings';
import { ShieldFx } from './shield';
import { Trails } from './trails';
import { PLANT_SLOTS, STONE_SLOTS, TREE_SLOTS, craterGeometry, natureGeometry, rampGeometry, obstacleModel, patchGeometry, patches, plants } from './nature';
import { WORLD_LOOKS } from './worlds';
import type { WorldId } from '../sim/Tuning';
import { DEBRIS_MODELS, lightBar, playerCarGeometry, policeGeometry, propGeometry, type DebrisModel, type PoliceModel } from './vehicles';
import {
  INTERCEPTOR_CAR, LIGHT, PATROL_CAR, PLAYER_CAR, blobTexture, grassTexture, mineGeometry, rockGeometry,
  spikeGeometry, treasureGeometry, treeGeometry, heliGeometry, landerGeometry, vanGeometry, crateGeometry, bagGeometry,
  POWER_COLOUR, repairGeometry, boostGeometry, shieldGeometry, starGeometry } from './models';

const dummy = new THREE.Object3D();
/** Metres per repeat of the grass texture. */
const GROUND_TILE = 11;
/** The crate model is 1.3 m; smash piles use bigger boxes (`CHASE.pileBox`). */
const CRATE_SCALE = CHASE.pileBox / 1.3;
/** Takedown scrap: parts per takedown, throw speed (m/s), seconds on the ground, most at once, size. */
const DEBRIS = { pieces: 6, speed: 9, life: 4, max: 60, scale: 1.3 };
/**
 * Roadblock cones. Roadblock cars park across your path, so their left side faces you: two cones `out` m out from
 * that side, `spread` m towards each end of the car.
 */
const CONE = { out: 2.1, spread: 1.1 };
/**
 * Turning camera: how fast it follows the car's heading (per second), and after a crash spin or a flight, for `settle`
 * s, it swings back no faster than `backRate` rad/s.
 */
const CAM = { follow: 3, settle: 1.2, backRate: 1.6 };
/** Busted cinematic: how much closer the camera ends (0.55 = 55% nearer) and how far it circles (radians). */
const CINE_ZOOM = 0.55;
const CINE_TURN = 0.5;

/** One instanced mesh: call `put` for each copy this frame, then `end`. */
/** Checkpoint colours by kind: park green, drift pink, smash orange, grab gold. */
const CP_COLOUR = {
  park: new THREE.Color(0x3fe07a),
  drift: new THREE.Color(0xff4fd8),
  smash: new THREE.Color(0xff8a1f),
  grab: new THREE.Color(0xffd84a),
};

class Pool {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, readonly max: number) {
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }
  put(x: number, y: number, z: number, rotY = 0, sx = 1, sy = sx, sz = sx, color?: THREE.Color): void {
    if (this.n >= this.max) return;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    this.mesh.setMatrixAt(this.n, dummy.matrix);
    if (color) this.mesh.setColorAt(this.n, color);
    this.n++;
  }
  /** Like put, but tumbling (debris): any rotation, one scale. */
  putTumble(x: number, y: number, z: number, rx: number, ry: number, rz: number, s: number): void {
    if (this.n >= this.max) return;
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    this.mesh.setMatrixAt(this.n, dummy.matrix);
    this.n++;
  }
  end(): void {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.n = 0;
  }
}

/** Seconds a pebble bump's hop lasts on screen. */
const BUMP_TIME = 0.22;
/** A particle: a spark or bit (falls), or dust and smoke (`puff`: floats, swells, then shrinks away). */
interface Particle { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; color: THREE.Color; spin: number; puff?: boolean }
/** A piece of police car flying off on a takedown (Kenney debris model), tumbling, then lying on the ground. */
interface Debris { kind: DebrisModel; x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; ry: number; rz: number; spin: number; life: number }
interface Ring { x: number; z: number; r: number; t: number; max: number; color: number }

const matte = (opts: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...opts });

export class View {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(45, 1, 1, 400);
  private ground: THREE.Mesh;
  private groundTex: THREE.Texture;
  /** The ground with lakes (shown instead of the flat ground when lakes are on). */
  private lakeGround: LakeMesh;
  /** Drift smoke and turbo flame behind your car (soft sprites; src/world/trails.ts). */
  private trails: Trails;
  private lakesOn = false;
  private playerMesh: THREE.Mesh;
  private playerShadow: THREE.Mesh;
  private pools: Record<string, Pool> = {};
  private particles: Particle[] = [];
  private debris: Debris[] = [];
  /** Graphics quality (Settings): low = no dust or exhaust, fewer plants, lower resolution. */
  private low = false;
  private patchColours = WORLD_LOOKS.grass.patches.map((c) => new THREE.Color(c));
  /** The world being drawn (its look: sky, ground, trees), and the sky light it tints. */
  private world: WorldId = 'grass';
  private hemi: THREE.HemisphereLight;
  private lakeTex: THREE.Texture;
  private skids: { x: number; z: number; rot: number; t: number }[] = [];
  private skidTimer = 0;
  private rings: Ring[] = [];
  private ringMeshes: THREE.Mesh[] = [];
  private flashes: { x: number; z: number; t: number; r: number }[] = [];
  private flashMeshes: THREE.Mesh[] = [];
  private chunkVersion = -1;
  private camTarget = new THREE.Vector3();
  private camYaw = -Math.PI / 2;
  /** Seconds left of the gentle swing back after a spin or a flight (CAM). */
  private camSettle = 0;
  private shake = 0;
  /** A pebble bump: seconds left of the jolt and how hard (the car bounces and rocks a little). */
  private bumpT = 0;
  private bumpK = 0;
  private frameDt = 0;
  private speedZoom = 0.6;
  private pointer: THREE.Mesh;
  /** Busted cinematic, 0 to 1 (set by main): the camera closes in on the car and circles it slowly. */
  cinematic = 0;
  private heli: THREE.Group;
  private carId: CarId = 'getaway';
  /** Kenney Car Kit models on (Settings → Experiments → Car models). */
  private kit = false;
  private rotor: THREE.Mesh;
  private rotor2: THREE.Mesh;
  private heliShadow: THREE.Mesh;
  /** On the Moon the helicopter is a lander: its body, and a flickering thruster flame. */
  private heliBody: THREE.Mesh;
  private landerBody: THREE.Mesh;
  private flame: THREE.Mesh;
  private time = 0;
  private tmp = new THREE.Vector3();
  private shield = new ShieldFx();
  private puColours = { repair: new THREE.Color(POWER_COLOUR.repair), boost: new THREE.Color(POWER_COLOUR.boost), shield: new THREE.Color(POWER_COLOUR.shield), star: new THREE.Color(POWER_COLOUR.star) };

  constructor(parent: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.info.autoReset = true;
    parent.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(0x9fd8f0);
    this.scene.fog = new THREE.Fog(0x9fd8f0, 110, 200);
    this.hemi = new THREE.HemisphereLight(0xf2f8ff, 0x6a7f3c, 1.55);
    this.scene.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xffe6c4, 2.35);
    sun.position.set(-0.5, 1, 0.35);
    this.scene.add(sun);

    this.groundTex = grassTexture();
    // A finer ground pattern rushes past faster: more sense of speed.
    this.groundTex.repeat.set(400 / GROUND_TILE, 400 / GROUND_TILE);
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: this.groundTex }));
    this.scene.add(this.ground);
    this.lakeTex = grassTexture();
    this.lakeGround = new LakeMesh(this.lakeTex, GROUND_TILE);
    this.lakeGround.group.visible = false;
    this.scene.add(this.lakeGround.group);
    this.trails = new Trails(this.scene);
    this.trails.setDust(WORLD_LOOKS.grass.dust);

    const blob = blobTexture();
    const shadowMat = new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false });
    const shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

    this.playerMesh = new THREE.Mesh(PLAYER_CAR(), matte());
    this.playerShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.playerShadow.scale.set(5, 1, 3.2);
    this.scene.add(this.playerMesh, this.playerShadow);
    // Shield power-up: an energy dome round the car while it lasts (src/world/shield.ts).
    this.scene.add(this.shield.group);
    // Chase mode: a green arrow on the ground beside the car, always pointing at the next checkpoint.
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(0, 1.1);
    arrowShape.lineTo(0.9, -0.3);
    arrowShape.lineTo(0.3, -0.1);
    arrowShape.lineTo(0.3, -0.9);
    arrowShape.lineTo(-0.3, -0.9);
    arrowShape.lineTo(-0.3, -0.1);
    arrowShape.lineTo(-0.9, -0.3);
    arrowShape.closePath();
    this.pointer = new THREE.Mesh(
      new THREE.ShapeGeometry(arrowShape).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }),
    );
    this.pointer.visible = false;
    this.scene.add(this.pointer);
    // The helicopter (chase, 5 stars): body, a spinning rotor and its shadow.
    this.heli = new THREE.Group();
    this.heliBody = new THREE.Mesh(heliGeometry(), matte());
    this.landerBody = new THREE.Mesh(landerGeometry(), matte());
    this.flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.6, 10).rotateX(Math.PI).translate(0, -2.0, 0), new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.landerBody.visible = this.flame.visible = false;
    this.heli.add(this.heliBody, this.landerBody, this.flame);
    this.rotor = new THREE.Mesh(new THREE.BoxGeometry(9, 0.08, 0.45), new THREE.MeshLambertMaterial({ color: 0x222222 }));
    this.rotor.position.y = 1.45;
    this.rotor2 = this.rotor.clone();
    this.rotor2.rotation.y = Math.PI / 2;
    this.heli.add(this.rotor, this.rotor2);
    this.heli.visible = false;
    this.heliShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.heliShadow.scale.set(7, 1, 4);
    this.heliShadow.visible = false;
    this.scene.add(this.heli, this.heliShadow);

    const add = (name: string, pool: Pool) => {
      this.pools[name] = pool;
      this.scene.add(pool.mesh);
    };
    add('rock', new Pool(rockGeometry(), matte({ flatShading: true }), 400));
    add('tree', new Pool(treeGeometry(), matte({ flatShading: true }), 500));
    add('treeShadow', new Pool(shadowGeo, shadowMat, 500));
    // Nature Kit trees, stones and plants (filled in when the kit is on, see reset).
    for (const k of [...TREE_SLOTS, ...STONE_SLOTS]) add(k, new Pool(new THREE.BufferGeometry(), matte(), 500));
    for (const k of PLANT_SLOTS) add(k, new Pool(new THREE.BufferGeometry(), matte(), 400));
    add('ramp', new Pool(rampGeometry(), matte({ side: THREE.DoubleSide }), 60));
    add('patch', new Pool(patchGeometry(), new THREE.MeshLambertMaterial({ depthWrite: false }), 120));
    add('patrol', new Pool(PATROL_CAR(), matte(), 40));
    add('interceptor', new Pool(INTERCEPTOR_CAR(), matte(), 40));
    add('van', new Pool(vanGeometry(), matte(), 8));
    // Helicopter bomb marks: a red ring and a fill that grows until it drops.
    add('dropRing', new Pool(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3b2f, transparent: true, opacity: 0.9, depthWrite: false }), 8));
    add('dropFill', new Pool(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3b2f, transparent: true, opacity: 0.3, depthWrite: false }), 8));
    add('wreck', new Pool(PATROL_CAR(), matte({ color: 0x3a3a3a }), 40));
    add('carShadow', new Pool(shadowGeo, shadowMat, 80));
    add('red', new Pool(LIGHT(), new THREE.MeshBasicMaterial({ color: 0xff2a2a }), 80));
    add('blue', new Pool(LIGHT(), new THREE.MeshBasicMaterial({ color: 0x2a7bff }), 80));
    add('cpRing', new Pool(new THREE.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }), 2));
    add('cpFill', new Pool(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, depthWrite: false }), 2));
    add('cpBeacon', new Pool(new THREE.CylinderGeometry(0.8, 0.8, 1, 12, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), 2));
    add('crate', new Pool(crateGeometry(), matte(), 16));
    // Kenney-only props, filled in when the kit is switched on (reset).
    for (const k of DEBRIS_MODELS) add(k, new Pool(new THREE.BufferGeometry(), matte(), DEBRIS.max));
    add('cone', new Pool(new THREE.BufferGeometry(), matte(), 40));
    // Power-ups: one pool per kind, plus a ring and a short light beam in its colour.
    add('repair', new Pool(repairGeometry(), matte(), 3));
    add('boost', new Pool(boostGeometry(), matte(), 3));
    add('shield', new Pool(shieldGeometry(), matte({ emissive: 0x1a4a55 }), 3));
    add('star', new Pool(starGeometry(), matte(), 3));
    add('puRing', new Pool(new THREE.RingGeometry(1.9, 2.3, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }), 4));
    add('puBeam', new Pool(new THREE.CylinderGeometry(0.5, 0.5, 1, 10, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), 4));
    add('bag', new Pool(bagGeometry(), matte({ flatShading: true }), 2));
    add('treasure', new Pool(treasureGeometry(), matte({ flatShading: true }), 6));
    add('lootRing', new Pool(new THREE.RingGeometry(3.2, 3.8, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.8, depthWrite: false }), 6));
    add('beacon', new Pool(new THREE.CylinderGeometry(0.6, 0.6, 1, 10, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), 6));
    add('bullet', new Pool(new THREE.SphereGeometry(0.22, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffe27a }), 80));
    add('slick', new Pool(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x15161c, transparent: true, opacity: 0.82, depthWrite: false }), 30));
    add('mine', new Pool(mineGeometry(), matte(), 20));
    add('spike', new Pool(spikeGeometry(), matte(), 20));
    // Tyre marks left while the car slides (drift steering).
    add('skid', new Pool(new THREE.PlaneGeometry(1.0, 0.38).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1d2a16, transparent: true, opacity: 0.35, depthWrite: false }), 600));
    add('particle', new Pool(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), 400));

    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5fd0ff, transparent: true, depthWrite: false }));
      m.visible = false;
      this.ringMeshes.push(m);
      this.scene.add(m);
    }
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffb03a, transparent: true, depthWrite: false }));
      m.visible = false;
      this.flashMeshes.push(m);
      this.scene.add(m);
    }
  }

  /**
   * New run: forgets the last one. The player's car model follows the car driven (CARS look), and `kit` switches all
   * vehicles between the Kenney models and the code-made ones.
   */
  reset(carId: CarId = 'getaway', kit = this.kit): void {
    this.cinematic = 0;
    if (kit !== this.kit) {
      this.kit = kit;
      this.carId = '' as CarId;
      for (const k of ['patrol', 'interceptor', 'van', 'crate'] as PoliceModel[]) {
        this.pools[k].mesh.geometry.dispose();
        this.pools[k].mesh.geometry = policeGeometry(k, kit);
      }
      this.pools.wreck.mesh.geometry.dispose();
      this.pools.wreck.mesh.geometry = policeGeometry('patrol', kit);
      this.natureModels();
      for (const k of [...DEBRIS_MODELS, 'cone'] as const) {
        this.pools[k].mesh.geometry.dispose();
        this.pools[k].mesh.geometry = (kit && propGeometry(k)) || new THREE.BufferGeometry();
      }
    }
    if (carId !== this.carId) {
      this.carId = carId;
      this.playerMesh.geometry.dispose();
      this.playerMesh.geometry = playerCarGeometry(carId, this.kit);
      const look = CARS[carId].look;
      this.playerShadow.scale.set((look.length ?? 3.6) * 1.4, 1, (look.width ?? 1.95) * 1.65);
    }
    this.chunkVersion = -1;
    this.particles = [];
    this.trails.clear();
    this.debris = [];
    this.skids = [];
    this.rings = [];
    this.flashes = [];
    this.camTarget.set(0, 0, 0);
    this.shake = 0;
    this.speedZoom = 0.6;
  }

  resize(w: number, h: number): void {
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Reacts to the sim's events (bursts, rings, shake), then draws the run. */
  render(run: Run, settings: Settings, dt: number): void {
    this.time += dt;
    this.frameDt = dt;
    if ((run.options.world ?? 'grass') !== this.world) this.setWorld(run.options.world ?? 'grass');
    if ((settings.quality === 'low') !== this.low) this.setQuality(settings.quality === 'low');
    if (!!run.options.lakes !== this.lakesOn) {
      this.lakesOn = !!run.options.lakes;
      this.ground.visible = !this.lakesOn;
      this.lakeGround.group.visible = this.lakesOn;
    }
    this.events(run, settings);
    this.updateCamera(run, settings, dt);
    this.drawWorld(run);
    this.drawSkids(run, dt);
    this.trails.update(run.car, run.freeTurbo > 0 || (run.boost && run.turbo > 0), run.car.y <= 0 && run.sink <= 0, dt, this.low ? 0.5 : 1);
    this.drawEffects(dt);
    this.drawDebris(dt);
    this.renderer.render(this.scene, this.camera);
  }

  private events(run: Run, settings: Settings): void {
    for (const e of run.events) {
      if (e.type === 'takedown' || e.type === 'wreck') {
        this.burst(e.x, e.z, 14, [0xf4f6fa, 0x1f5fd6, 0x444444, 0xffb03a], 10);
        if (this.kit) this.scrap(e.x, e.z);
        this.flash(e.x, e.z, 2.6);
        if (settings.shake) this.shake = Math.max(this.shake, 0.35);
      } else if (e.type === 'hit') {
        this.burst(e.x, e.z, 6, [0xffd35a, 0xffffff], 6);
        if (settings.shake) this.shake = Math.max(this.shake, 0.8);
      } else if (e.type === 'blast') {
        this.flash(e.x, e.z, e.r);
        this.burst(e.x, e.z, 18, [0xff6a2a, 0xffc23a, 0x333333], 14);
        if (settings.shake) this.shake = Math.max(this.shake, 0.6);
      } else if (e.type === 'emp') this.rings.push({ x: e.x, z: e.z, r: e.r, t: 0, max: 0.45, color: 0x5fd0ff });
      else if (e.type === 'crate') {
        this.burst(e.x, e.z, 14, [0xb5813f, 0x8a5a26, 0xffd84a], 9);
        if (settings.shake) this.shake = Math.max(this.shake, 0.3);
      } else if (e.type === 'checkpoint') {
        this.rings.push({ x: e.x, z: e.z, r: 12, t: 0, max: 0.5, color: 0x3fe07a });
        this.burst(e.x, e.z, 20, [0x3fe07a, 0xffffff, 0xffd84a], 10);
      } else if (e.type === 'rob') {
        this.burst(e.x, e.z, 26, [0xffd84a, 0x3b7049, 0xfff2a0], 12);
        this.flash(e.x, e.z, 4);
        if (settings.shake) this.shake = Math.max(this.shake, 0.4);
      } else if (e.type === 'oil') this.burst(e.x, e.z, 10, [0x15161c, 0x3a3f55], 6);
      else if (e.type === 'splash') {
        this.burst(e.x, e.z, 22, (WORLD_LOOKS[this.world].lavaGlow ? [0xffb020, 0xff5a1f, 0x333333] : [0x9fe3ff, 0xffffff, 0x3fb4e0]), 9);
        this.rings.push({ x: e.x, z: e.z, r: 6, t: 0, max: 0.6, color: 0xbfefff });
      } else if (e.type === 'busted' && e.by !== 'drowned') this.burst(run.car.x, run.car.z, 24, [0x1d1f24, 0xff8a1f, 0x444444], 14);
      else if (e.type === 'crash') {
        // Sparks and bits where two cars (or a car and a rock) slam together.
        this.burst(e.x, e.z, 12, [0xffd34d, 0xff8a1f, 0xdddddd], 9);
        if (settings.shake) this.shake = Math.max(this.shake, 0.5);
      } else if (e.type === 'bump') {
        this.bumpT = BUMP_TIME;
        this.bumpK = e.k;
        if (settings.shake) this.shake = Math.max(this.shake, 0.12 * e.k);
      } else if (e.type === 'spikes') this.burst(e.x, e.z, 10, [0x333333, 0xffcc00], 6);
      else if (e.type === 'power') {
        this.rings.push({ x: e.x, z: e.z, r: 5, t: 0, max: 0.4, color: POWER_COLOUR[e.kind] });
        this.burst(e.x, e.z, 16, [POWER_COLOUR[e.kind], 0xffffff], 8);
      } else if (e.type === 'blocked') {
        this.shield.flare();
        this.burst(e.x, e.z, 8, [POWER_COLOUR.shield, 0xffffff], 6);
      }
    }
  }

  private burst(x: number, z: number, n: number, colors: number[], speed: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.8);
      const life = 0.5 + Math.random() * 0.6;
      this.particles.push({
        x, y: 0.8, z, vx: Math.cos(a) * s, vy: 4 + Math.random() * 6, vz: Math.sin(a) * s, life, max: life,
        size: 0.25 + Math.random() * 0.35, color: new THREE.Color(colors[i % colors.length]), spin: Math.random() * 6,
      });
    }
    if (this.particles.length > 380) this.particles.splice(0, this.particles.length - 380);
  }

  /** Throws car parts (doors, bumper, tyres...) out of a takedown. */
  private scrap(x: number, z: number): void {
    for (let i = 0; i < DEBRIS.pieces; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = DEBRIS.speed * (0.5 + Math.random() * 0.7);
      this.debris.push({
        kind: DEBRIS_MODELS[i % DEBRIS_MODELS.length], x, y: 0.9, z, vx: Math.cos(a) * s, vy: 5 + Math.random() * 5, vz: Math.sin(a) * s,
        rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6, spin: 6 + Math.random() * 8, life: DEBRIS.life,
      });
    }
    if (this.debris.length > DEBRIS.max) this.debris.splice(0, this.debris.length - DEBRIS.max);
  }

  private drawDebris(dt: number): void {
    for (const d of this.debris) {
      d.life -= dt;
      const flying = d.y > 0.15 || d.vy > 0;
      if (flying) {
        d.vy -= 18 * dt;
        d.x += d.vx * dt;
        d.y = Math.max(0.15, d.y + d.vy * dt);
        d.z += d.vz * dt;
        d.rx += d.spin * dt;
        d.rz += d.spin * 0.7 * dt;
        // A bounce, then it settles flat-ish.
        if (d.y <= 0.15 && d.vy < -3) { d.vy *= -0.35; d.vx *= 0.5; d.vz *= 0.5; d.spin *= 0.4; }
      }
      // Sinks into the ground over its last half second.
      const sink = Math.min(0, d.life - 0.5) * 0.8;
      this.pools[d.kind].putTumble(d.x, d.y + sink, d.z, flying ? d.rx : 0, d.ry, flying ? d.rz : 0, DEBRIS.scale);
    }
    this.debris = this.debris.filter((d) => d.life > 0);
    for (const k of DEBRIS_MODELS) this.pools[k].end();
  }

  private flash(x: number, z: number, r: number): void {
    this.flashes.push({ x, z, t: 0, r });
  }

  private updateCamera(run: Run, s: Settings, dt: number): void {
    const car = run.car;
    const lead = 0.55;
    // The busted cinematic drops the look-ahead (the car stands in the middle), zooms in and circles a little.
    const cine = this.cinematic * this.cinematic * (3 - 2 * this.cinematic);
    const want = this.tmp.set(car.x + car.vx * lead * (1 - cine), 0, car.z + car.vz * lead * (1 - cine));
    if (this.camTarget.lengthSq() === 0) this.camTarget.copy(want);
    this.camTarget.lerp(want, Math.min(1, dt * 4));
    const portrait = this.camera.aspect < 1;
    // Zoom with speed: close in when slow (start, after a crash), out at top speed and further with turbo.
    const speed = Math.hypot(car.vx, car.vz);
    // Wide range (Keval, v0.8.2): close when slow so low speed still feels quick, well out at top speed and turbo.
    const wantZoom = 0.6 + 0.5 * Math.min(1.4, speed / CAR.speed);
    this.speedZoom += (wantZoom - this.speedZoom) * Math.min(1, dt * (wantZoom < this.speedZoom ? 3 : 1.2));
    const dist = { near: 32, mid: 42, far: 54 }[s.zoom] * (portrait ? 1.35 : 1) * this.speedZoom * (1 - CINE_ZOOM * cine);
    const tilt = THREE.MathUtils.degToRad(s.tilt);
    // The camera sits "behind": south when north-up, behind the car when it turns with it.
    let yaw = Math.PI / 2;
    if (s.rotate) {
      // A crash spin or a flight (Keval, 10 Dec 2026: the camera whirled with the car): the camera holds its angle
      // while the car is out of control or in the air, then swings back gently, never faster than CAM.backRate.
      if (car.spin > 0 || car.y > 0) this.camSettle = CAM.settle;
      else {
        this.camSettle = Math.max(0, this.camSettle - dt);
        const target = car.heading + Math.PI;
        let turn = Math.atan2(Math.sin(target - this.camYaw), Math.cos(target - this.camYaw)) * Math.min(1, dt * CAM.follow);
        if (this.camSettle > 0) turn = Math.max(-CAM.backRate * dt, Math.min(CAM.backRate * dt, turn));
        this.camYaw += turn;
      }
      yaw = this.camYaw + CINE_TURN * cine;
    } else this.camYaw = car.heading + Math.PI;
    const flat = s.tilt >= 89 ? 0.01 : Math.cos(tilt) * dist;
    const cam = this.camera;
    cam.position.set(this.camTarget.x + Math.cos(yaw) * flat, Math.sin(tilt) * dist, this.camTarget.z + Math.sin(yaw) * flat);
    if (s.tilt >= 89) cam.up.set(-Math.cos(yaw), 0, -Math.sin(yaw));
    else cam.up.set(0, 1, 0);
    if (this.shake > 0) {
      cam.position.x += (Math.random() - 0.5) * this.shake;
      cam.position.z += (Math.random() - 0.5) * this.shake;
      this.shake = Math.max(0, this.shake - dt * 2.5);
    }
    cam.lookAt(this.camTarget);
    // Ground follows the camera; the texture is offset so the grass stays put in the world.
    this.ground.position.set(this.camTarget.x, 0, this.camTarget.z);
    if (this.lakesOn) this.lakeGround.update(run.seed, this.camTarget.x, this.camTarget.z, WORLDS[this.world].lakes);
    this.groundTex.offset.set(this.camTarget.x / GROUND_TILE, -this.camTarget.z / GROUND_TILE);
  }

  private drawWorld(run: Run): void {
    const P = this.pools;
    if (run.chunkVersion !== this.chunkVersion) {
      this.chunkVersion = run.chunkVersion;
      const kit = this.kit;
      for (const list of run.obstacles.values())
        for (const o of list) {
          if (o.kind === 'rock') (kit ? P[STONE_SLOTS[obstacleModel(o, this.world)]] : P.rock).put(o.x, 0, o.z, o.rot, o.s);
          else {
            (kit ? P[TREE_SLOTS[obstacleModel(o, this.world)]] : P.tree).put(o.x, 0, o.z, o.rot, o.s);
            P.treeShadow.put(o.x + 0.6, 0.03, o.z + 0.3, 0, 4 * o.s, 1, 4 * o.s);
          }
        }
      if (kit) {
        // Low graphics: every other plant.
        let n = 0;
        plants(run, (i, x, z, rot, sz) => (!this.low || n++ % 2 === 0) && P[PLANT_SLOTS[i]].put(x, 0, z, rot, sz));
        // Pebbles: drawn with the world's small-stone models (in its plant slots).
        const look = WORLD_LOOKS[this.world];
        for (const list of run.pebbles.values())
          for (const pb of list) P[PLANT_SLOTS[look.plants.indexOf(look.pebbles[pb.kind % look.pebbles.length])]].put(pb.x, 0, pb.z, pb.rot, pb.s * look.pebbleScale);
        for (const list of run.ramps.values()) for (const r of list) P.ramp.put(r.x, 0, r.z, -r.dir);
        patches(run, (c, x, z, rot, sz) => P.patch.put(x, 0.015, z, rot, sz, 1, sz, this.patchColours[c]));
      }
      for (const k of ['rock', 'tree', 'treeShadow', 'patch', 'ramp', ...TREE_SLOTS, ...STONE_SLOTS, ...PLANT_SLOTS]) P[k].end();
    }

    const car = run.car;
    const blink = car.invuln > 0 && Math.floor(this.time * 20) % 2 === 0;
    this.playerMesh.visible = !blink;
    // Drowning: the car sinks under the water.
    // A pebble bump: a quick hop and rock (view only; the sim jolts the heading and speed).
    this.bumpT = Math.max(0, this.bumpT - this.frameDt);
    const bump = this.bumpT > 0 ? Math.sin((1 - this.bumpT / BUMP_TIME) * Math.PI) * this.bumpK : 0;
    this.playerMesh.position.set(car.x, car.y + bump * 0.18 - run.sink * SINK_DEPTH, car.z);
    this.playerMesh.rotation.y = -car.heading;
    // Lean into turns a little; tumble a bit in the air after a big hit.
    this.playerMesh.rotation.x = car.y > 0 ? Math.sin(this.time * 9) * 0.25 : run.steer * 0.06 + bump * 0.09;
    this.playerShadow.position.set(car.x, 0.04, car.z);
    this.playerShadow.visible = run.sink < 0.2;
    // Shield: blinks in its last 1.5 s so you know it's running out.
    {
      const look = CARS[this.carId].look;
      this.shield.update(car.x, car.y - run.sink * SINK_DEPTH, car.z, car.heading, look.length ?? 3.6, look.width ?? 1.95, run.shield, this.frameDt);
    }
    this.playerShadow.rotation.y = -car.heading;

    const flashOn = Math.floor(this.time * 6) % 2 === 0;
    for (const p of run.police) {
      const rot = -p.heading;
      if (p.wreck > 0) {
        P.wreck.put(p.x, 0, p.z, rot);
        if (Math.random() < 0.3) this.particles.push({ x: p.x, y: 1.4, z: p.z, vx: 0, vy: 2.5, vz: 0, life: 0.8, max: 0.8, size: 0.5, color: new THREE.Color(0x555555), spin: 1 });
        continue;
      }
      P[p.kind].put(p.x, p.y, p.z, rot);
      // Roadblock: two cones on the side facing you.
      if (p.role === 'block' && this.kit)
        for (const end of [-1, 1])
          P.cone.put(p.x + Math.cos(p.heading) * CONE.spread * end - Math.sin(p.heading) * CONE.out, 0, p.z + Math.sin(p.heading) * CONE.spread * end + Math.cos(p.heading) * CONE.out, rot);
      if (p.kind === 'van') P.carShadow.put(p.x, 0.04, p.z, rot, 6.4, 1, 3.6);
      else P.carShadow.put(p.x, 0.04, p.z, rot, 5, 1, 3.2);
      // Light bar: two halves across the roof, swapping colour.
      const { roof, back } = lightBar(p.kind, this.kit);
      const lx = Math.cos(p.heading) * -back;
      const lz = Math.sin(p.heading) * -back;
      const sx = -Math.sin(p.heading) * 0.3;
      const sz = Math.cos(p.heading) * 0.3;
      // Light bars flash only on police that are after you (or in a roadblock).
      const stunned = p.stun > 0 && Math.floor(this.time * 12) % 2 === 0;
      if (!stunned && (p.role === 'chase' || p.role === 'block')) {
        (flashOn ? P.red : P.blue).put(p.x + lx + sx, roof + p.y, p.z + lz + sz, rot);
        (flashOn ? P.blue : P.red).put(p.x + lx - sx, roof + p.y, p.z + lz - sz, rot);
      }
    }
    const c = run.checkpoint;
    const d = c ? Math.hypot(c.x - car.x, c.z - car.z) : 0;
    this.pointer.visible = !!c && d > c.r && run.mode === 'playing';
    if (c) {
      const a = Math.atan2(c.z - car.z, c.x - car.x);
      this.pointer.position.set(car.x + Math.cos(a) * 4.2, 0.12, car.z + Math.sin(a) * 4.2);
      this.pointer.rotation.y = -a;
      this.pointer.scale.setScalar(1.3 + Math.sin(this.time * 6) * 0.1);
    }
    if (c) {
      const col = CP_COLOUR[c.kind];
      if (c.kind === 'grab') {
        // A cash bag on a short timer: it bobs and spins, the ring blinks faster as time runs out.
        P.bag.put(c.x, Math.sin(this.time * 5) * 0.25 + 0.3, c.z, this.time * 2, 1.8);
        const blink = c.timeLeft < 4 && Math.floor(this.time * 8) % 2 === 0;
        if (!blink) P.cpRing.put(c.x, 0.07, c.z, 0, 4, 4, 4, col);
      } else {
        P.cpRing.put(c.x, 0.07, c.z, 0, c.r, c.r, c.r, col);
        P.cpFill.put(c.x, 0.05, c.z, 0, Math.max(0.05, c.fill) * c.r, 1, Math.max(0.05, c.fill) * c.r, col);
      }
      P.cpBeacon.put(c.x, 0, c.z, 0, 1, 16, 1, col);
      for (const k of c.crates) if (!k.hit) P.crate.put(k.x, k.y, k.z, -k.rot, CRATE_SCALE);
    }
    for (const u of run.powerups) {
      const bob = 1.3 + Math.sin(this.time * 3 + u.id) * 0.25;
      P[u.kind].put(u.x, bob, u.z, this.time * 1.8 + u.id, 1.5);
      P.puRing.put(u.x, 0.06, u.z, 0, 1 + Math.sin(this.time * 5 + u.id) * 0.06, 1, 1 + Math.sin(this.time * 5 + u.id) * 0.06, this.puColours[u.kind]);
      P.puBeam.put(u.x, 0, u.z, 0, 1, 7, 1, this.puColours[u.kind]);
      P.carShadow.put(u.x, 0.04, u.z, 0, 2.2, 1, 2.2);
    }
    for (const l of run.loot) {
      P.treasure.put(l.x, 0, l.z, -l.heading + this.time * 0.6);
      const pulse = 1 + Math.sin(this.time * 4 + l.id) * 0.08;
      P.lootRing.put(l.x, 0.06, l.z, this.time, pulse);
      P.beacon.put(l.x, 0, l.z, 0, 1, 14, 1);
      P.carShadow.put(l.x, 0.04, l.z, 0, 4.2, 1, 4.2);
    }
    for (const b of run.bullets) P.bullet.put(b.x, 1.3, b.z);
    for (const s of run.slicks) P.slick.put(s.x, 0.05, s.z, 0, s.r * Math.min(1, s.life * 2), 1, s.r * Math.min(1, s.life * 2));
    for (const m of run.mines) P.mine.put(m.x, 0, m.z, this.time);
    for (const s of run.spikes) P.spike.put(s.x, 0.02, s.z, -s.angle, s.half * 2, 1, 1);
    for (const b of run.drops) {
      const k = 1 - b.t / b.max;
      P.dropRing.put(b.x, 0.08, b.z, 0, b.r);
      P.dropFill.put(b.x, 0.06, b.z, 0, Math.max(0.05, k) * b.r);
    }
    const h = run.heli;
    this.heli.visible = this.heliShadow.visible = !!h;
    if (h) {
      this.heli.position.set(h.x, HELI.height + Math.sin(this.time * 2) * 0.3, h.z);
      const moon = this.world === 'moon';
      this.heli.rotation.set(0, -h.heading, moon ? 0 : 0.12);
      this.flame.scale.set(1, 0.8 + Math.random() * 0.4, 1);
      this.rotor.rotation.y = this.time * 25;
      this.rotor2.rotation.y = this.time * 25 + Math.PI / 2;
      this.heliShadow.position.set(h.x, 0.05, h.z);
      this.heliShadow.rotation.y = -h.heading;
    }
    for (const k of ['repair', 'boost', 'shield', 'star', 'puRing', 'puBeam', 'crate', 'bag', 'van', 'dropRing', 'dropFill', 'patrol', 'interceptor', 'wreck', 'carShadow', 'red', 'blue', 'cpRing', 'cpFill', 'cpBeacon', 'treasure', 'lootRing', 'beacon', 'bullet', 'slick', 'mine', 'spike', 'cone']) P[k].end();
  }

  /** Leaves tyre marks at the rear wheels while the car slides sideways; they fade out over a few seconds. */
  private drawSkids(run: Run, dt: number): void {
    this.skidTimer -= dt;
    if (dt > 0 && this.skidTimer <= 0) {
      this.skidTimer = 0.022;
      this.skidMarks(run.car, 0.22);
      // Police drift too: their tyre marks (only near you, to keep the count down).
      for (const p of run.police)
        if (p.wreck <= 0 && p.role === 'chase' && Math.hypot(p.x - run.car.x, p.z - run.car.z) < 45) this.skidMarks(p, 0.3);
      if (this.skids.length > 590) this.skids.splice(0, this.skids.length - 590);
    }
    const P = this.pools.skid;
    for (const s of this.skids) {
      s.t += dt;
      const k = Math.max(0, 1 - s.t / 4);
      P.put(s.x, 0.03, s.z, s.rot, 1, 1, k);
    }
    this.skids = this.skids.filter((s) => s.t < 4);
    P.end();
  }

  /** Tyre marks at a car's rear wheels while it slides sideways. (No box puffs behind cars: Keval, 9 Dec 2026.) */
  private skidMarks(c: { x: number; z: number; heading: number; vx: number; vz: number }, minSlip: number): void {
    const speed = Math.hypot(c.vx, c.vz);
    if (speed < 5) return;
    const travel = Math.atan2(c.vz, c.vx);
    const slip = Math.abs(Math.atan2(Math.sin(travel - c.heading), Math.cos(travel - c.heading)));
    if (slip < minSlip) return;
    const fx = Math.cos(c.heading), fz = Math.sin(c.heading);
    for (const side of [-0.85, 0.85]) this.skids.push({ x: c.x - fx * 1.1 - fz * side, z: c.z - fz * 1.1 + fx * side, rot: -travel, t: 0 });
  }

  private drawEffects(dt: number): void {
    const P = this.pools.particle;
    for (const p of this.particles) {
      p.life -= dt;
      const k = Math.max(0, p.life / p.max);
      if (p.puff) {
        // Dust and smoke: drifts up and slows, swells, then shrinks away at the end.
        const drag = Math.max(0, 1 - 3 * dt);
        p.vx *= drag;
        p.vz *= drag;
        p.vy *= drag;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const s = p.size * (1 + (1 - k) * 1.6) * Math.min(1, k / 0.35);
        P.put(p.x, p.y, p.z, p.spin * p.life, s, s, s, p.color);
        continue;
      }
      p.vy -= 18 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.1, p.y + p.vy * dt);
      p.z += p.vz * dt;
      if (p.y <= 0.1) { p.vx *= 0.9; p.vz *= 0.9; }
      P.put(p.x, p.y, p.z, p.spin * p.life, p.size * (0.4 + k * 0.6), p.size * (0.4 + k * 0.6), p.size * (0.4 + k * 0.6), p.color);
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    P.end();

    this.ringMeshes.forEach((m) => (m.visible = false));
    this.rings = this.rings.filter((r) => (r.t += dt) < r.max);
    this.rings.forEach((r, i) => {
      const m = this.ringMeshes[i];
      if (!m) return;
      const k = r.t / r.max;
      m.visible = true;
      m.position.set(r.x, 0.3, r.z);
      m.scale.setScalar(r.r * (0.3 + 0.7 * k));
      (m.material as THREE.MeshBasicMaterial).color.setHex(r.color);
      (m.material as THREE.MeshBasicMaterial).opacity = 1 - k;
    });
    this.flashMeshes.forEach((m) => (m.visible = false));
    this.flashes = this.flashes.filter((f) => (f.t += dt) < 0.3);
    this.flashes.forEach((f, i) => {
      const m = this.flashMeshes[i];
      if (!m) return;
      const k = f.t / 0.3;
      m.visible = true;
      m.position.set(f.x, 0.8, f.z);
      m.scale.setScalar(f.r * (0.5 + k * 0.7));
      (m.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - k);
    });
  }

  /** Screen position (CSS px) of a world point, and whether it's on screen. */
  project(x: number, z: number, w: number, h: number): { x: number; y: number; on: boolean; behind: boolean } {
    const v = this.tmp.set(x, 0.8, z).project(this.camera);
    const behind = v.z > 1;
    const sx = ((v.x + 1) / 2) * w;
    const sy = ((1 - v.y) / 2) * h;
    return { x: sx, y: sy, behind, on: !behind && sx > 0 && sx < w && sy > 0 && sy < h };
  }

  /** Graphics quality: resolution, and (through `low`) plants. */
  private setQuality(low: boolean): void {
    this.low = low;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, low ? 1 : 2));
    this.chunkVersion = -1;
  }

  /** Switches the look to another world: sky, light, ground texture, lake colours, patches, trees and stones. */
  private setWorld(world: WorldId): void {
    this.world = world;
    const look = WORLD_LOOKS[world];
    (this.scene.background as THREE.Color).setHex(look.sky);
    (this.scene.fog as THREE.Fog).color.setHex(look.sky);
    this.hemi.color.setHex(look.skyLight);
    this.hemi.groundColor.setHex(look.groundLight);
    (this.pointer.material as THREE.MeshBasicMaterial).color.setHex(look.pointer ?? 0xffffff);
    const tex = grassTexture(look.ground);
    tex.repeat.copy(this.groundTex.repeat);
    this.groundTex.dispose();
    this.groundTex = tex;
    (this.ground.material as THREE.MeshLambertMaterial).map = tex;
    (this.ground.material as THREE.MeshLambertMaterial).needsUpdate = true;
    this.lakeTex.dispose();
    this.lakeTex = grassTexture(look.ground);
    this.lakeGround.setLook(this.lakeTex, look.shore, look.water, !!look.lavaGlow);
    this.patchColours = look.patches.map((c) => new THREE.Color(c));
    this.trails.setDust(look.dust);
    // The Moon: craters instead of patches, and the helicopter becomes a lander.
    const patch = this.pools.patch.mesh;
    patch.geometry.dispose();
    patch.geometry = look.craters ? craterGeometry() : patchGeometry();
    (patch.material as THREE.MeshLambertMaterial).vertexColors = !!look.craters;
    (patch.material as THREE.MeshLambertMaterial).needsUpdate = true;
    const moon = world === 'moon';
    this.heliBody.visible = this.rotor.visible = this.rotor2.visible = !moon;
    this.landerBody.visible = this.flame.visible = moon;
    (this.pools.skid.mesh.material as THREE.MeshBasicMaterial).color.setHex(look.skid);
    this.natureModels();
    this.chunkVersion = -1;
  }

  /** Puts the current world's Nature Kit models into the tree, stone and plant slots (empty with the old models). */
  private natureModels(): void {
    for (const k of [...TREE_SLOTS, ...STONE_SLOTS, ...PLANT_SLOTS]) {
      this.pools[k].mesh.geometry.dispose();
      this.pools[k].mesh.geometry = (this.kit && natureGeometry(this.world, k)) || new THREE.BufferGeometry();
    }
  }

  /** Draw calls and triangles of the last frame (for ?stats). */
  stats(): { calls: number; tris: number } {
    return { calls: this.renderer.info.render.calls, tris: this.renderer.info.render.triangles };
  }
}
