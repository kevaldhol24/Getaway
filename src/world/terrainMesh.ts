import * as THREE from 'three';
import { TERRAIN } from '../sim/Tuning';
import { terrainHeight } from '../sim/terrain';

/** The hills-and-lakes ground: a grid round the camera, rebuilt when the camera moves a cell. Sizes in m. */
const SIZE = 300;
const CELL = 3;
const N = SIZE / CELL;
/** Grass tint, sand near the water, dark lake bed (multiplied with the grass texture). */
const LOW = new THREE.Color(0xa8c8a0);
const HIGH = new THREE.Color(0xffffff);
/** Extra light and shade on slopes facing towards / away from the sun (per m of rise over one cell). */
const SLOPE_SHADE = 0.22;
const SAND = new THREE.Color(0xf0d9a0);
const BED = new THREE.Color(0x9a8a6a);
/** Sand from the waterline up to this far above it (m). */
const SHORE = 1.1;

export class TerrainMesh {
  readonly group = new THREE.Group();
  private geo: THREE.BufferGeometry;
  private water: THREE.Mesh;
  private cx = NaN;
  private cz = NaN;
  private seed = NaN;

  constructor(tex: THREE.Texture, private tile: number) {
    this.geo = new THREE.PlaneGeometry(SIZE, SIZE, N, N).rotateX(-Math.PI / 2);
    this.geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array((N + 1) * (N + 1) * 3), 3));
    const grid = new THREE.Mesh(this.geo, new THREE.MeshLambertMaterial({ map: tex, vertexColors: true }));
    grid.frustumCulled = false;
    this.water = new THREE.Mesh(
      new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: 0x3fb4e0, transparent: true, opacity: 0.82 }),
    );
    this.water.position.y = TERRAIN.water;
    this.group.add(grid, this.water);
  }

  /** Centres the grid on (x, z), rebuilding heights when it has moved a cell or the run's seed changed. */
  update(seed: number, x: number, z: number): void {
    const cx = Math.round(x / CELL);
    const cz = Math.round(z / CELL);
    this.water.position.x = x;
    this.water.position.z = z;
    if (cx === this.cx && cz === this.cz && seed === this.seed) return;
    this.cx = cx;
    this.cz = cz;
    this.seed = seed;
    const pos = this.geo.attributes.position as THREE.BufferAttribute;
    const uv = this.geo.attributes.uv as THREE.BufferAttribute;
    const col = this.geo.attributes.color as THREE.BufferAttribute;
    const ox = cx * CELL - SIZE / 2;
    const oz = cz * CELL - SIZE / 2;
    const c = new THREE.Color();
    for (let j = 0, i = 0; j <= N; j++)
      for (let k = 0; k <= N; k++, i++) {
        const wx = ox + k * CELL;
        const wz = oz + j * CELL;
        const h = terrainHeight(seed, wx, wz);
        // Sun from -x, +z (as the scene's light): slopes facing it lighter, the far side darker.
        const facing = (terrainHeight(seed, wx - 1, wz) - h) * 1 + (terrainHeight(seed, wx, wz - 1) - h) * 0.7;
        pos.setXYZ(i, wx, h, wz);
        uv.setXY(i, wx / this.tile, -wz / this.tile);
        const above = h - TERRAIN.water;
        if (above < 0) c.copy(BED);
        else if (above < SHORE) c.copy(SAND).lerp(LOW, above / SHORE);
        else c.copy(LOW).lerp(HIGH, Math.min(1, Math.max(0, (h + 3) / 6)));
        c.multiplyScalar(Math.min(1.15, Math.max(0.7, 1 + facing * SLOPE_SHADE)));
        col.setXYZ(i, c.r, c.g, c.b);
      }
    pos.needsUpdate = uv.needsUpdate = col.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}
