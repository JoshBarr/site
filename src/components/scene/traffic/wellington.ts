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
import {
  expandEdges,
  type EdgeData,
  type EdgeRequest,
  type EdgeReply,
} from "./streetEdges";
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
  index: Uint16Array | Uint32Array,
  normal?: Float32Array
) {
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(position, 3));
  geo.setAttribute("finish", new BufferAttribute(finish, 3));
  geo.setIndex(new BufferAttribute(index, 1));

  if (normal) geo.setAttribute("normal", new BufferAttribute(normal, 3));
  else geo.computeVertexNormals();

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

function edgeMesh({ position, finish, indices, normal }: EdgeData) {
  const geo = geometry(position, finish, indices, normal);
  geo.setDrawRange(0, indices.length);

  return geo;
}

export function decodeEdges(...args: EdgeRequest) {
  return edgeMesh(expandEdges(...args));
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
  private worker?: Worker | null;
  private job?: {
    page: Page;
    source: ArrayBuffer;
    close: boolean;
    reply?: EdgeReply;
  };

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

  // Start on first demand, after the streets have mounted. A blocked
  // worker falls back to local expansion for the lifetime of the layer.
  private startWorker() {
    if (typeof Worker === "undefined") return null;

    try {
      const worker = new Worker(new URL("./edgeWorker.ts", import.meta.url));
      worker.onmessage = ({ data }: MessageEvent<EdgeReply>) => {
        if (this.job) this.job.reply = data;
      };

      worker.onerror = (event) => {
        event.preventDefault();
        worker.terminate();
        this.worker = null;
        this.job = undefined;
        console.warn("Expanding street edges locally", event.message);
      };

      return worker;
    } catch (error) {
      console.warn("Expanding street edges locally", error);

      return null;
    }
  }

  private install(page: Page, close: boolean, reply?: EdgeReply) {
    try {
      if (reply && "error" in reply) throw Error(reply.error);

      const geo = reply
        ? edgeMesh(reply)
        : decodeEdges(page.data!, page.x, page.z, close);

      if (page.mesh) {
        page.mesh.geometry.dispose();
        page.mesh.geometry = geo;
      } else {
        page.mesh = new Mesh(geo, this.edge);
        page.mesh.receiveShadow = true;
        this.group.add(page.mesh);
      }

      if (page.shelters) {
        page.clearings ??= page.shelters.map(([, x, , z, , width, depth]) =>
          keepShrubsOff(x, z, Math.hypot(width, depth) / 2)
        );
        page.models?.dispose();
        page.models = shelterPage(page.shelters, close, this.materials);
        page.mesh.add(page.models.group);
      }

      page.close = close;
    } catch (e) {
      this.drop(page);
      page.retry = performance.now() + 30000;
      console.error(e);
    }
  }

  update(eye: Vector3, view: Frustum) {
    // Limit expansions to one per frame and prefer missing visible pages
    // over a detail change. Keep the old mesh until its replacement is ready.
    const ready = this.job?.reply ? this.job : undefined;

    if (ready) this.job = undefined;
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

      // Discard late work after a turn, LOD reversal or eviction. A
      // reloaded page has a new source even if the coordinates match.
      if (
        ready?.page === page &&
        ready.source === page.data &&
        ready.close === close
      ) {
        this.install(page, close, ready.reply);
        continue;
      }

      const cost = distance + (page.mesh ? 500 : 0);

      if (page.close !== close && cost < priority) {
        expand = page;
        near = close;
        priority = cost;
      }
    }

    if (expand?.data && !this.job) {
      const args: EdgeRequest = [expand.data, expand.x, expand.z, near];

      if (this.worker === undefined) this.worker = this.startWorker();

      if (this.worker) {
        // Clone the compact source so the other LOD can reuse it. Only
        // one job can be in flight, even during a sustained camera move.
        this.job = { page: expand, source: expand.data, close: near };
        this.worker.postMessage(args);
      } else {
        this.install(expand, near);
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
    this.worker?.terminate();
    this.worker = undefined;
    this.job = undefined;

    for (const page of this.active) this.drop(page);
    this.seal.dispose();
    this.edge.dispose();
    this.materials.frame.dispose();
    this.materials.glass.dispose();
  }
}
