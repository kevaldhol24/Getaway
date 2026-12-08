import * as THREE from 'three';
import { LAKES } from '../sim/Tuning';
import { lakeBed } from '../sim/lakes';

/**
 * The ground when lakes are on: a grid round the camera (flat grass, dipping into lake beds with sandy shores) and a
 * water surface. Rebuilt when the camera moves a cell. Sizes in m.
 */
const SIZE = 300;
const CELL = 3;
const N = SIZE / CELL;
/** Tints multiplied with the grass texture: grass as it is, sand at the shore, a dark bed under the water. */
const GRASS = new THREE.Color(0xffffff);
const SAND = new THREE.Color(0xf6dc9a);
const BED = new THREE.Color(0x8f9a6a);

export class LakeMesh {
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
      new THREE.MeshLambertMaterial({ color: 0x3fb4e0, transparent: true, opacity: 0.85 }),
    );
    this.water.position.y = LAKES.water;
    this.group.add(grid, this.water);
  }

  /** Centres the grid on (x, z), rebuilding it when it has moved a cell or the run's seed changed. */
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
        const h = lakeBed(seed, wx, wz);
        pos.setXYZ(i, wx, h, wz);
        uv.setXY(i, wx / this.tile, -wz / this.tile);
        // Sand from where the bed starts dipping to just under the water line, then the dark bed.
        if (h < LAKES.water * 1.6) c.copy(BED);
        else if (h < 0) c.copy(SAND);
        else c.copy(GRASS);
        col.setXYZ(i, c.r, c.g, c.b);
      }
    pos.needsUpdate = uv.needsUpdate = col.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}
