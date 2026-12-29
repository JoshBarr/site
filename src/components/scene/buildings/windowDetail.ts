import type { TileObjects } from "./tiles";
import {
  BufferAttribute,
  BufferGeometry,
  Mesh,
  type Material,
  type Vector3,
} from "three/webgpu";
import {
  FLUSH,
  RECESS,
  windowMesh,
} from "../../../../scripts/buildings/window_mesh.mjs";
import { ABOVE_GROUND } from "./decode";
import { CLADDING, TRIM_ROWS } from "./seed";
import { DOWNPIPE, LEFT_CORNER, PANEL, RIGHT_CORNER } from "./wallEnds";
import { faceLookup, type Layout } from "./windowLayout";
import { send, sendRange } from "../upload";
import { REFLECTION_LAYER } from "../environment";
import { blank, drawOnce, standIn } from "../pipelines";

export { decodeWindows } from "./windowLayout";

export interface WallSource {
  p: ArrayLike<number>;
  e: ArrayLike<number>;
  attribute: BufferAttribute;
  start: number;
  count: number;
}

type Patch = {
  position: Float32Array;
  extra: Uint16Array;
  faces: number[];
  close: boolean;
};

const rails = [0, 0.5, 0.74, 0.78];

function buildWall(
  source: WallSource,
  layout: Layout,
  i: number,
  faces: number[],
  close: boolean
): Patch {
  const { walls, boxes, starts } = layout;
  const { p, e } = source;

  const a = walls[i * 6],
    b = walls[i * 6 + 1],
    foot = walls[i * 6 + 2];

  const count = walls[i * 6 + 4];

  const x = p[a * 3],
    z = p[a * 3 + 2],
    y = p[foot * 3 + 1];

  const dx = p[b * 3] - x,
    dz = p[b * 3 + 2] - z,
    width = Math.hypot(dx, dz);

  const topA = p[a * 3 + 1],
    topB = p[b * 3 + 1];

  const profile = e[a * 4 + 3] & ~255,
    seed = e[a * 4 + 1];

  const panes: [string, number, number, number, number][] = [];
  const details: { panes: number; rail: number }[] = [];
  const modes: number[] = [];

  for (let j = 0; j < count; j++) {
    const k = 4 * (starts[i] + j);

    const lights = boxes[k + 2] >>> 13,
      bar = boxes[k + 3] >>> 13;

    const sill = (boxes[k + 2] & 8191) / 100,
      head = (boxes[k + 3] & 8191) / 100;

    panes.push([
      lights ? "window" : "door",
      (boxes[k] * width) / 65535,
      (boxes[k + 1] * width) / 65535,
      sill,
      head,
    ]);
    details.push({ panes: lights || 1, rail: rails[bar] });
    modes.push(208 + lights + bar * 4);
  }

  const ends = layout.ends?.[i] ?? 0;

  const vertices = count
    ? windowMesh(
        { a: [0, 0, topA - y], b: [width, 0, topB - y], bottom: 0 },
        { boxes: panes, details },
        close,
        true,
        {
          boards: ((profile >> 8) & 3) === CLADDING.boards,
          left: (ends & LEFT_CORNER) !== 0,
          right: (ends & RIGHT_CORNER) !== 0,
          pipe: (ends & DOWNPIPE) !== 0,
          recess: ends & PANEL ? FLUSH : RECESS,
        }
      )
    : [];

  const position = new Float32Array(vertices.length * 3),
    extra = new Uint16Array(vertices.length * 4);

  const unit = 65535 / ABOVE_GROUND.range;

  const groundA = e[a * 4] - unit * (topA - y),
    groundB = e[b * 4] - unit * (topB - y);

  for (let j = 0; j < vertices.length; j++) {
    const [u, h, d, type, id] = vertices[j];
    const f = u / width;
    position[3 * j] = x + f * dx - (d * dz) / width;
    position[3 * j + 1] = y + h;
    position[3 * j + 2] = z + f * dz + (d * dx) / width;
    extra[4 * j] = Math.round(groundA + f * (groundB - groundA) + unit * h);
    extra[4 * j + 1] = seed;
    let code = 0;

    if (type === 1 || type === 4) {
      const [, l, r, s, t] = panes[id];
      const corner = Number(2 * u > l + r) + 2 * Number(2 * h > s + t);
      extra[4 * j + 2] = ((starts[i] + id) & 8191) * 8 + corner;
      code = close ? (type === 1 ? 244 : 245) : modes[id];
    } else if (type === 5) code = TRIM_ROWS;
    else if (type) code = type === 2 ? 246 : type === 3 ? 247 : 248;
    else
      extra[4 * j + 2] = Math.round(
        (walls[i * 6 + 5] || e[foot * 4 + 2]) + unit * h
      );
    extra[4 * j + 3] = profile | code;
  }

  return { position, extra, faces, close };
}

// One extra draw per nearby tile. Hold the original index values until
// the tile leaves street range. Positions in the city pool never move.
export class WindowPage {
  readonly mesh: Mesh;
  readonly saved;
  private pending = false;
  private readonly find;
  private readonly active = new Map<number, Patch>();
  private readonly last = [Infinity, Infinity, Infinity];
  private from = Infinity;
  private until = 0;
  constructor(
    private source: WallSource,
    private layout: Layout,
    material: Material
  ) {
    const { attribute, start, count, p } = source;
    this.saved = attribute.array.slice(start, start + count);
    this.find = faceLookup(this.saved, p.length / 3);
    this.mesh = new Mesh(new BufferGeometry(), material);
    this.mesh.matrixAutoUpdate = false;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.name = "Street windows";
  }
  private patch(faces: number[], hide: boolean) {
    const { attribute, start } = this.source;

    for (const first of faces) {
      for (let j = first; j < first + 3; j++)
        attribute.array[start + j] = hide ? this.saved[first] : this.saved[j];
      this.from = Math.min(this.from, start + first);
      this.until = Math.max(this.until, start + first + 3);
    }
  }
  private upload() {
    if (this.from === Infinity) return;
    const { attribute } = this.source;
    const base = this.from & ~1;
    sendRange(
      attribute,
      base,
      Math.min(attribute.array.length, (this.until + 1) & ~1) - base
    );
    this.from = Infinity;
    this.until = 0;
  }
  // Use whole openings for light spill at either distance. Exclude the
  // replaced triangles from the shader-grid lookup without cutting holes
  // in the occlusion mesh. Called once when this page first sees night.
  lighting(
    emit: (
      x: number,
      y: number,
      z: number,
      nx: number,
      nz: number,
      bay: number,
      raw: number
    ) => void
  ) {
    const { p, e } = this.source;
    const { walls, starts, boxes } = this.layout;
    const index = this.saved.slice();

    for (let i = 0; i < walls.length / 6; i++) {
      const a = walls[i * 6],
        b = walls[i * 6 + 1],
        c = walls[i * 6 + 2],
        d = walls[i * 6 + 3];

      const faces = this.find(a, b, c, d);

      if (faces.length !== 2) continue;

      for (const first of faces) index.fill(index[first], first, first + 3);

      const x = p[a * 3],
        z = p[a * 3 + 2],
        dx = p[b * 3] - x,
        dz = p[b * 3 + 2] - z;

      const width = Math.hypot(dx, dz);

      for (let j = 0; j < walls[i * 6 + 4]; j++) {
        const id = starts[i] + j,
          k = 4 * id;

        if (!(boxes[k + 2] >>> 13)) continue;
        const u = (boxes[k] + boxes[k + 1]) / 131070;

        const y =
          p[c * 3 + 1] + ((boxes[k + 2] & 8191) + (boxes[k + 3] & 8191)) / 200;

        const ground = (v: number) =>
          p[v * 3 + 1] -
          ABOVE_GROUND.min -
          (e[v * 4] * ABOVE_GROUND.range) / 65535;

        const above = y - ground(a) * (1 - u) - ground(b) * u;

        if (above < 0.75 || above > 7) continue;
        emit(
          x + dx * u,
          y,
          z + dz * u,
          -dz / width,
          dx / width,
          id & 8191,
          e[a * 4 + 1]
        );
      }
    }

    return index;
  }
  update(eye: Vector3, limit: number, budgetMs = Infinity, depth = true) {
    if (
      !this.pending &&
      Math.hypot(
        eye.x - this.last[0],
        eye.y - this.last[1],
        eye.z - this.last[2]
      ) < 1.5
    )
      return false;
    this.last[0] = eye.x;
    this.last[1] = eye.y;
    this.last[2] = eye.z;

    if (!depth && this.layout.painted && !this.active.size) return false;
    const { p } = this.source;
    const { walls } = this.layout;
    let changed = false;

    const todo: {
      i: number;
      close: boolean;
      faces: number[];
      distance: number;
    }[] = [];

    for (let i = 0; i < walls.length / 6; i++) {
      const a = walls[i * 6],
        b = walls[i * 6 + 1],
        c = walls[i * 6 + 2],
        d = walls[i * 6 + 3];

      const x = p[a * 3],
        z = p[a * 3 + 2],
        dx = p[b * 3] - x,
        dz = p[b * 3 + 2] - z;

      const x0 = eye.x - x,
        z0 = eye.z - z;

      const along = Math.min(
        1,
        Math.max(0, (x0 * dx + z0 * dz) / (dx * dx + dz * dz))
      );

      const height = Math.max(
        0,
        p[c * 3 + 1] - eye.y,
        eye.y - Math.max(p[a * 3 + 1], p[b * 3 + 1])
      );

      const distance =
        (x0 - dx * along) ** 2 + (z0 - dz * along) ** 2 + height * height;

      const previous = this.active.get(i);

      const facing = z0 * dx - x0 * dz;

      const close =
        depth &&
        facing > 0 &&
        distance < (limit + (previous?.close ? 4 : 0)) ** 2;

      if (
        !close &&
        (this.layout.painted ||
          !(distance < (limit * 3 + (previous ? 6 : 0)) ** 2))
      ) {
        if (previous) {
          this.patch(previous.faces, false);
          this.active.delete(i);
          changed = true;
        }

        continue;
      }

      if (previous?.close === close) continue;
      const faces = previous?.faces ?? this.find(a, b, c, d);

      if (faces.length !== 2) continue;
      todo.push({ i, close, faces, distance });
    }

    this.pending = false;
    const until = performance.now() + budgetMs;

    for (const { i, close, faces } of todo.sort(
      (a, b) => a.distance - b.distance
    )) {
      if (changed && performance.now() >= until) {
        this.pending = true;
        break;
      }

      const patch = buildWall(this.source, this.layout, i, faces, close);

      if (!this.active.has(i)) this.patch(faces, true);
      this.active.set(i, patch);
      changed = true;
    }

    if (!changed) return false;
    this.upload();
    let vertices = 0;

    for (const w of this.active.values()) vertices += w.position.length / 3;
    let g = this.mesh.geometry;

    if (vertices > (g.attributes.position?.count ?? 0)) {
      g.dispose();
      this.mesh.geometry = g = new BufferGeometry();
      const size = 2 ** Math.ceil(Math.log2(vertices));
      g.setAttribute(
        "position",
        new BufferAttribute(new Float32Array(size * 3), 3)
      );
      g.setAttribute(
        "extra",
        new BufferAttribute(new Uint16Array(size * 4), 4, true)
      );
    }

    let cursor = 0;

    for (const w of this.active.values()) {
      if (!w.position.length) continue;
      g.attributes.position.array.set(w.position, 3 * cursor);
      g.attributes.extra.array.set(w.extra, 4 * cursor);
      cursor += w.position.length / 3;
    }

    for (const a of Object.values(g.attributes))
      if (a instanceof BufferAttribute) send(a, vertices);
    g.setDrawRange(0, vertices);
    this.mesh.visible = vertices > 0;

    return true;
  }
  dispose() {
    for (const w of this.active.values()) this.patch(w.faces, false);
    this.upload();
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
  }
}

/** Three vertices as a page's are, for its shader to be built before any. */
const blankPage = () => ({
  position: blank(3),
  extra: new BufferAttribute(new Uint16Array(12), 4, true),
});

/**
 * For the pages' shaders, in the view and in the sea's mirror, to be there
 * before the first building's near enough to have one.
 */
export function windowStandIns(material: Material, mirrored: boolean) {
  const view = standIn(material, blankPage());

  if (!mirrored) return [view];
  const mirror = drawOnce(standIn(material, blankPage()));
  mirror.layers.set(REFLECTION_LAYER);

  return [view, mirror];
}

// The tile already owns the layout. Only the nearby mesh is transient.
export class StreetWindows {
  private pages = new Map<TileObjects, { page: WindowPage; seen: boolean }>();
  constructor(
    private readonly size: number,
    private readonly depth = true
  ) {}
  use(
    key: TileObjects,
    layout: Layout,
    source: () => WallSource,
    material: Material,
    eye: Vector3,
    mount: (mesh: Mesh) => void,
    changed: () => void
  ) {
    let slot = this.pages.get(key);

    if (!slot) {
      const page = new WindowPage(source(), layout, material);
      slot = { page, seen: true };
      this.pages.set(key, slot);
      mount(page.mesh);
    }

    slot.seen = true;

    if (slot.page.update(eye, this.size, 2.5, this.depth)) changed();

    return slot.page;
  }
  finish(dispose = false) {
    let removed = false;

    for (const [key, slot] of this.pages) {
      if (dispose || !slot.seen) {
        slot.page.dispose();
        removed = true;

        this.pages.delete(key);
      } else slot.seen = false;
    }

    return removed;
  }
}
