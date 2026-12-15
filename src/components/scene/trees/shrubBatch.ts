import {
  Group,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  type Material,
  Mesh,
} from "three/webgpu";
import { NEAR_SHADOW_LAYER } from "../environment";
import { DrawList } from "../multiDraw";
import { send } from "../upload";
import { SHRUB_RANGES, shrubAttributes } from "./geometry";

interface Chunk {
  data?: Float32Array;
}

// Each chunk contributes a prefix of its randomly ordered shrubs. Remember
// which prefixes we packed so a stationary view costs no copies or uploads.
class Prefixes {
  private data: Float32Array[] = [];
  private counts: number[] = [];
  private length = 0;
  private changed = false;
  instances = 0;

  begin() {
    this.length = this.instances = 0;
    this.changed = false;
  }

  push(data: Float32Array, count: number) {
    const i = this.length++;

    if (this.data[i] !== data || this.counts[i] !== count) {
      this.changed = true;
      this.data[i] = data;
      this.counts[i] = count;
    }

    this.instances += count;
  }

  end() {
    if (this.data.length !== this.length) {
      this.data.length = this.counts.length = this.length;
      this.changed = true;
    }

    return this.changed;
  }

  write(out: InstancedInterleavedBuffer["array"], first: number) {
    let at = first * STRIDE;

    for (let i = 0; i < this.length; i++) {
      const data = this.data[i];
      const total = data.length / 4;

      for (let j = 0; j < this.counts[i]; j++) {
        out[at++] = data[j * 4];
        out[at++] = data[j * 4 + 1];
        out[at++] = data[j * 4 + 2];
        out[at++] = data[j * 4 + 3];
        // The shader thins by rank within the original, unthinned chunk.
        out[at++] = (j + 0.5) / total;
      }
    }
  }
}

const STRIDE = 5;

/** One draw per shape per pass. Put casters first within each shape
 * so the shadow pass can read a prefix of the same instance buffer. */
export class PooledShrubs {
  readonly object = new Group();
  private readonly mesh: Mesh<InstancedBufferGeometry>;
  private readonly shadowMesh: Mesh<InstancedBufferGeometry>;
  private readonly list = new DrawList(2);
  private readonly shadowList = new DrawList(2);
  private readonly groups = SHRUB_RANGES.map(() => ({
    casters: new Prefixes(),
    rest: new Prefixes(),
  }));
  private buffer!: InstancedInterleavedBuffer;

  constructor(material: Material) {
    this.object.matrixAutoUpdate = false;
    this.mesh = this.createMesh(material);
    this.shadowMesh = this.createMesh(material);
    this.shadowMesh.layers.set(NEAR_SHADOW_LAYER);
    this.shadowMesh.castShadow = true;
    this.resize(4096);
  }

  private createMesh(material: Material) {
    const mesh = new Mesh(new InstancedBufferGeometry(), material);
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.visible = false;
    this.object.add(mesh);

    return mesh;
  }

  private resize(capacity: number) {
    this.buffer = new InstancedInterleavedBuffer(
      new Float32Array(capacity * STRIDE),
      STRIDE
    );
    const shrub = new InterleavedBufferAttribute(this.buffer, 4, 0);
    const rank = new InterleavedBufferAttribute(this.buffer, 1, 4);

    for (const [mesh, list] of [
      [this.mesh, this.list],
      [this.shadowMesh, this.shadowList],
    ] as const) {
      const geometry = new InstancedBufferGeometry();
      const { lobe, index } = shrubAttributes();
      geometry.setAttribute("lobe", lobe);
      geometry.setIndex(index);
      geometry.setAttribute("shrub", shrub);
      geometry.setAttribute("shrubRank", rank);
      list.attach(geometry);
      mesh.geometry.dispose();
      mesh.geometry = geometry;
    }
  }

  add(chunk: Chunk, data: Float32Array) {
    chunk.data = data;
  }

  remove(chunk: Chunk) {
    chunk.data = undefined;
  }

  begin() {
    for (const { casters, rest } of this.groups) {
      casters.begin();
      rest.begin();
    }
  }

  draw(chunk: Chunk, count: number, far: boolean, castShadow: boolean) {
    if (!chunk.data || !count) return;
    const group = this.groups[far ? 1 : 0];
    (castShadow ? group.casters : group.rest).push(chunk.data, count);
  }

  end() {
    let total = 0;
    let changed = false;

    for (const { casters, rest } of this.groups) {
      if (casters.end()) changed = true;

      if (rest.end()) changed = true;
      total += casters.instances + rest.instances;
    }

    if (!changed) return;

    if (total > this.buffer.count)
      this.resize(Math.max(total, this.buffer.count * 2));

    this.list.begin();
    this.shadowList.begin();
    let first = 0;

    for (let i = 0; i < this.groups.length; i++) {
      const { casters, rest } = this.groups[i];
      const range = SHRUB_RANGES[i];
      const count = casters.instances + rest.instances;
      const array = this.buffer.array;
      casters.write(array, first);
      rest.write(array, first + casters.instances);
      this.list.push(range.start, range.count, first, count);
      this.shadowList.push(range.start, range.count, first, casters.instances);
      first += count;
    }

    send(this.buffer, total);
    this.mesh.visible = this.list.end() > 0;
    this.shadowMesh.visible = this.shadowList.end() > 0;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.shadowMesh.geometry.dispose();
    this.object.clear();
  }
}
