import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  Vector3,
  type Frustum,
} from "three/webgpu";
import { pixelAngle } from "../landmarks/common";
import { keepShrubsOff } from "../trees/Shrubs";
import { VERTICAL_SCALE } from "../terrain/scale";
import { shelterMaterials, shelterPage, type Shelter } from "./busShelters";
import { streetFinish, streetEdgeLOD } from "./pilotMesh";
import type { StreetFile } from "./streets";

const root = "/roads/wellington";

export interface WellingtonIndex {
  streets: string[];
  edges: [number, number, number, number][];
  shelters?: Shelter[];
}

async function packet(path: string, signal: AbortSignal) {
  const response = await fetch(root + "/" + path + ".bin", { signal });

  if (!response.ok || !response.body)
    throw Error("Street packet " + path + " " + response.status);

  return new Response(
    response.body.pipeThrough(new DecompressionStream("gzip"))
  ).arrayBuffer();
}

function geometry(
  position: Float32Array,
  finish: Float32Array,
  index: Uint16Array | Uint32Array
) {
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(position, 3));
  geo.setAttribute("finish", new BufferAttribute(finish, 3));
  geo.setIndex(new BufferAttribute(index, 1));
  geo.computeVertexNormals();

  return geo;
}

// Survey east and south are local 2 cm units. Heights are absolute cm
// above -10 m, with exaggeration applied once at decode.
export function decodeStreet(buffer: ArrayBuffer, key: string) {
  const [magic, n, count, bytes] = new Uint32Array(buffer, 0, 4);
  const meta = 16 + n * 12 + count * 2;

  if (magic !== 0x32434357 || meta + bytes !== buffer.byteLength || count % 3)
    throw Error("Invalid Wellington street " + key);

  const data: StreetFile = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, meta))
  );

  const [x, z] = key.split("_").map(Number);
  const deltas = new Uint16Array(buffer, 16, n * 6);
  const row = new Uint16Array(6);
  const signed = new Int16Array(row.buffer);
  const position = new Float32Array(3 * n);
  const finish = new Float32Array(3 * n);
  const paint = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 6; c++) row[c] += deltas[c * n + i];
    position[3 * i] = 1024 * x + row[0] / 50;
    position[3 * i + 1] = (row[2] / 100 - 10) * VERTICAL_SCALE;
    position[3 * i + 2] = 1024 * z + row[1] / 50;
    finish[3 * i] = 0.062;
    finish[3 * i + 1] = signed[3] / 100;
    finish[3 * i + 2] = -row[4] / 1000;
    paint[i] = row[5] / 1000;
  }

  const indices = new Uint16Array(buffer, 16 + n * 12, count).slice();

  for (let i = 1; i < count; i++) indices[i] += indices[i - 1];
  const geo = geometry(position, finish, indices);

  geo.setAttribute("paint", new BufferAttribute(paint, 1));

  return { data, geo };
}

// One copy of the selected detail level. The packed page is kept to
// rebuild it without another fetch when the camera crosses the LOD cut.
export function decodeEdges(
  buffer: ArrayBuffer,
  x: number,
  z: number,
  close = true
) {
  const [n, count, shared, total] = new Uint32Array(buffer, 0, 4);
  const offset = 16 + n * 28 + count * 4;

  if (shared > total || offset + total * 26 !== buffer.byteLength)
    throw Error("Invalid Wellington edge page");
  const rows = new Int16Array(buffer, 16, n * 14);
  const pairs = new Uint16Array(buffer, 16 + n * 28, count * 2);
  const detail = new Int16Array(buffer, offset);
  const bands = close ? 7 : 3;
  const extras = close ? total : shared;
  const quads = count * bands + extras;
  const position = new Float32Array(12 * quads);
  const finish = new Float32Array(12 * quads);

  const indices = new (4 * quads > 65535 ? Uint32Array : Uint16Array)(
    6 * quads
  );

  for (let i = 0; i < quads; i++) {
    const k = i * 4;
    indices.set([k, k + 1, k + 2, k + 2, k + 1, k + 3], i * 6);
  }

  for (let i = 0; i < count; i++) {
    const a = pairs[2 * i] * 14,
      b = pairs[2 * i + 1] * 14;

    if (a >= rows.length || b >= rows.length) throw Error("Invalid kerb index");

    const length = close
      ? Math.hypot(rows[a] - rows[b], rows[a + 1] - rows[b + 1]) / 100
      : 0;

    const flags = rows[a + 13] | rows[b + 13];

    const path = flags & 1,
      apron = flags & 2;

    const grass = apron ? 0.147 : 0.111;
    const paving = path || apron ? 0.172 : 0.117;

    for (let j = 0; j < 2; j++) {
      const p = j ? b : a;

      const u = x * 256 + rows[p] / 100,
        v = z * 256 + rows[p + 1] / 100;

      const y = (rows[p + 2] & 65535) / 100;

      const dx = rows[p + 3] / 10000,
        dz = -rows[p + 4] / 10000;

      const rise = rows[p + 5] / 1000;

      const start = rows[p + 6] / 100,
        end = rows[p + 7] / 100,
        reach = rows[p + 8] / 100;

      const inner = rows[p + 9] / 100,
        foot = rows[p + 10] / 100,
        toe = rows[p + 11] / 100,
        wall = rows[p + 12] / 100;

      let at = (i * bands * 4 + j * 2) * 3;

      function band(
        d0: number,
        y0: number,
        t0: number,
        d1: number,
        y1: number,
        t1: number,
        joint = 0
      ) {
        const spacing = joint === 2 ? 1.6 : 1;
        const s = j * Math.max(1, Math.round(length / spacing)) * spacing;
        position[at] = u + dx * d0;
        position[at + 1] = y + y0;
        position[at + 2] = v + dz * d0;
        position[at + 3] = u + dx * d1;
        position[at + 4] = y + y1;
        position[at + 5] = v + dz * d1;
        finish[at] = t0;
        finish[at + 1] = s;
        finish[at + 2] = joint;
        finish[at + 3] = t1;
        finish[at + 4] = s;
        finish[at + 5] = joint;
        at += 12;
      }

      if (!close) {
        band(0, 0, 0.148, end, foot, path ? 0.149 : 0.113);
        band(end, foot, 0.107, reach, toe, 0.101);
        band(reach, toe, 0.095, reach, wall, 0.058);
        continue;
      }

      const lip = Math.min(0.2, start);
      band(-0.27, 0.012, 0.088, 0, 0.012, 0.033);
      band(0, -0.012, 0.062, 0.018, rise, 0.156);
      band(0.018, rise, 0.236, lip, rise, 0.183, 1);
      band(lip, rise, grass, start, inner, grass);
      band(start, inner, paving, end, foot, paving, path ? 2 : 0);
      band(end, foot, apron ? 0.145 : 0.108, reach, toe, 0.097);
      band(reach, toe, 0.095, reach, wall, 0.058);
    }
  }

  for (let i = 0; i < extras; i++) {
    const tone = detail[i * 13 + 12] / 1000;

    for (let j = 0; j < 12; j += 3) {
      const k = i * 13 + j;
      const at = (count * bands + i) * 12 + j;
      position[at] = x * 256 + detail[k] / 100;
      position[at + 1] = (detail[k + 2] & 65535) / 100;
      position[at + 2] = z * 256 + detail[k + 1] / 100;
      finish[at] = tone;
    }
  }

  const geo = geometry(position, finish, indices);
  geo.setDrawRange(0, indices.length);

  return geo;
}

interface Page {
  x: number;
  z: number;
  box: Box3;
  pending?: AbortController;
  data?: ArrayBuffer;
  close?: boolean;
  mesh?: Mesh;
  shelters?: Shelter[];
  models?: ReturnType<typeof shelterPage>;
  clearings?: (() => void)[];
  retry?: number;
}

export class Wellington {
  readonly seal = streetFinish(true);
  readonly group = new Group();
  readonly edge = streetFinish();
  private materials = shelterMaterials();
  private streets: Set<string>;
  private pages = new Map<number, Page>();
  private active = new Set<Page>();
  private loading = 0;

  constructor(index: WellingtonIndex) {
    this.streets = new Set(index.streets);

    for (const [x, z, low, high] of index.edges) {
      const box = new Box3(
        new Vector3(x * 256 - 16, low - 3, z * 256 - 16),
        new Vector3(x * 256 + 272, high + 3, z * 256 + 272)
      );

      this.pages.set(x * 1024 + z, { x, z, box });
    }

    for (const row of index.shelters ?? []) {
      const [, x, y, z] = row;

      const page = this.pages.get(
        Math.floor(x / 256) * 1024 + Math.floor(z / 256)
      );

      if (!page) continue;
      (page.shelters ??= []).push(row);
      page.box.min.y = Math.min(page.box.min.y, y - (row[8] ?? 1));
      page.box.max.y = Math.max(page.box.max.y, y + 3);
    }
  }

  street(key: string, signal: AbortSignal) {
    if (!this.streets.has(key)) return;

    return packet("streets/" + key, signal).then((data) =>
      decodeStreet(data, key)
    );
  }

  private async load(page: Page) {
    const controller = new AbortController();
    page.pending = controller;
    this.active.add(page);
    this.loading++;

    try {
      const data = await packet(
        "edges/" + page.x + "_" + page.z,
        controller.signal
      );

      if (controller.signal.aborted) return;
      page.data = data;
    } catch (e) {
      if (!controller.signal.aborted) {
        page.retry = performance.now() + 30000;
        console.error(e);
      }
    } finally {
      this.loading--;
      page.pending = undefined;
    }
  }

  private release(page: Page) {
    page.clearings?.forEach((release) => release());
    page.clearings = undefined;
    page.models?.dispose();
    page.models = undefined;

    if (page.mesh) {
      this.group.remove(page.mesh);
      page.mesh.geometry.dispose();
      page.mesh = undefined;
    }

    page.close = undefined;
  }

  private drop(page: Page) {
    page.pending?.abort();
    this.release(page);
    page.data = undefined;
    this.active.delete(page);
  }

  update(eye: Vector3, view: Frustum) {
    // Limit expansions to one per frame and prefer missing visible pages
    // over a detail change. Keep the old mesh until its replacement is ready.
    let expand: Page | undefined;
    let near = false;
    let priority = Infinity;

    for (const page of this.active) {
      const distance = page.box.distanceToPoint(eye);

      if (distance > 640) {
        this.drop(page);
        continue;
      }

      // Retain the compact source while retreating. Buffers for a
      // suburb behind us need not follow us all the way to eviction.
      if (page.mesh && distance > 500) {
        this.release(page);
      }

      const visible = distance < 450 && view.intersectsBox(page.box);

      if (page.mesh) page.mesh.visible = visible;

      if (!visible || !page.data) continue;

      const close =
        streetEdgeLOD.select(
          distance * (page.close ? 0.9 : 1),
          pixelAngle.value
        ) === "kerb";

      const cost = distance + (page.mesh ? 500 : 0);

      if (page.close !== close && cost < priority) {
        expand = page;
        near = close;
        priority = cost;
      }
    }

    if (expand?.data) {
      try {
        const geo = decodeEdges(expand.data, expand.x, expand.z, near);

        if (expand.mesh) {
          expand.mesh.geometry.dispose();
          expand.mesh.geometry = geo;
        } else {
          expand.mesh = new Mesh(geo, this.edge);
          expand.mesh.receiveShadow = true;
          this.group.add(expand.mesh);
        }

        if (expand.shelters) {
          expand.clearings ??= expand.shelters.map(
            ([, x, , z, , width, depth]) =>
              keepShrubsOff(x, z, Math.hypot(width, depth) / 2)
          );
          expand.models?.dispose();
          expand.models = shelterPage(expand.shelters, near, this.materials);
          expand.mesh.add(expand.models.group);
        }

        expand.close = near;
      } catch (e) {
        this.drop(expand);
        expand.retry = performance.now() + 30000;
        console.error(e);
      }
    }

    if (this.loading >= 3) return;
    let next: Page | undefined;
    let score = Infinity;

    const cx = Math.floor(eye.x / 256),
      cz = Math.floor(eye.z / 256);

    for (let x = cx - 3; x <= cx + 3; x++)
      for (let z = cz - 3; z <= cz + 3; z++) {
        const page = this.pages.get(x * 1024 + z);

        if (
          !page ||
          page.data ||
          page.pending ||
          (page.retry && page.retry > performance.now())
        )
          continue;
        const distance = page.box.distanceToPoint(eye);

        if (distance > 490) continue;
        const priority = distance + (view.intersectsBox(page.box) ? 0 : 500);

        if (priority < score) {
          score = priority;
          next = page;
        }
      }

    if (next) void this.load(next);
  }

  dispose() {
    for (const page of this.active) this.drop(page);
    this.seal.dispose();
    this.edge.dispose();
    this.materials.frame.dispose();
    this.materials.glass.dispose();
  }
}
