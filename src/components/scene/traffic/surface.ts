import type { BufferGeometry } from "three/webgpu";

// The same indexed triangles the street material sees. A kerb can sit
// well above or below a separately sampled lane on a steep hillside.
interface Patch {
  geometry: BufferGeometry;
  faces: number[];
}

const cell = (x: number) => Math.floor(x / 12);
const key = (x: number, z: number) => x + z * 65536;

// Per cell: key delta, face count, then triangle deltas. Adjacent cells
// tend to share a strip, so predict each first face from the previous first.
export type SurfaceIndex = number[];

export class Asphalt {
  private cells = new Map<number, Patch[]>();

  static index(geometry: BufferGeometry): SurfaceIndex {
    const cells = new Map<number, number[]>();

    const p = geometry.getAttribute("position"),
      index = geometry.index!.array;

    // Street tiles register at full detail before their first draw.
    // Exclude the alternative distant indices from collision queries.
    const { start, count } = geometry.drawRange;
    const end = Math.min(start + count, index.length);

    for (let i = start; i < end; i += 3) {
      const a = index[i],
        b = index[i + 1],
        c = index[i + 2];

      const ax = p.getX(a),
        az = p.getZ(a);

      const bx = p.getX(b),
        bz = p.getZ(b);

      const cx = p.getX(c),
        cz = p.getZ(c);

      // Static tiles. Reject sides and undersides once, before indexing.
      if ((bx - ax) * (cz - az) - (bz - az) * (cx - ax) >= -1e-6) continue;
      const x0 = cell(Math.min(ax, bx, cx));
      const x1 = cell(Math.max(ax, bx, cx));
      const z0 = cell(Math.min(az, bz, cz));
      const z1 = cell(Math.max(az, bz, cz));

      for (let x = x0; x <= x1; x++)
        for (let z = z0; z <= z1; z++) {
          const k = key(x, z);
          let faces = cells.get(k);

          if (!faces) cells.set(k, (faces = []));
          faces.push(i);
        }
    }

    const packed: SurfaceIndex = [];

    let previousKey = 0,
      previousFirst = 0;

    for (const [k, faces] of cells) {
      packed.push(k - previousKey, faces.length);
      let last = previousFirst;

      for (const face of faces) {
        packed.push((face - last) / 3);
        last = face;
      }

      previousFirst = faces[0];
      previousKey = k;
    }

    return packed;
  }
  add(geometry: BufferGeometry, index = Asphalt.index(geometry)) {
    const keys: number[] = [];

    let k = 0,
      first = 0;

    for (let at = 0; at < index.length;) {
      k += index[at++];
      const count = index[at++];

      if (!Number.isInteger(count) || count < 1 || count > index.length - at)
        throw Error("Invalid road surface index");
      keys.push(k);
      const faces: number[] = [];
      let face = first;

      for (let j = 0; j < count; j++) {
        face += 3 * index[at++];
        faces.push(face);
      }

      first = faces[0];
      let patches = this.cells.get(k);

      if (!patches) this.cells.set(k, (patches = []));
      patches.push({ geometry, faces });
    }

    const release = () => {
      geometry.removeEventListener("dispose", release);

      for (const k of keys) {
        const patches = this.cells.get(k)!;

        if (patches.length === 1) this.cells.delete(k);
        else
          patches.splice(
            patches.findIndex((p) => p.geometry === geometry),
            1
          );
      }
    };

    geometry.addEventListener("dispose", release);
  }

  height(x: number, z: number, fallback: number) {
    const patches = this.cells.get(key(cell(x), cell(z)));

    if (!patches) return fallback;
    let top = -Infinity;

    for (const { geometry, faces } of patches) {
      const p = geometry.getAttribute("position"),
        index = geometry.index!.array;

      for (const i of faces) {
        const a = index[i],
          b = index[i + 1],
          c = index[i + 2];

        const x0 = p.getX(a),
          z0 = p.getZ(a);

        const bx = p.getX(b) - x0,
          bz = p.getZ(b) - z0,
          cx = p.getX(c) - x0,
          cz = p.getZ(c) - z0;

        const det = bx * cz - bz * cx;

        const u = ((x - x0) * cz - (z - z0) * cx) / det;
        const v = ((z - z0) * bx - (x - x0) * bz) / det;

        if (u >= 0 && v >= 0 && u + v <= 1) {
          const y = (1 - u - v) * p.getY(a) + u * p.getY(b) + v * p.getY(c);

          // The baked route carries the level. Keep wheels on that
          // level when two streets cross without an intersection.
          if (Math.abs(y - top) < 0.5) top = Math.max(top, y);
          else if (Math.abs(y - fallback) < Math.abs(top - fallback)) top = y;
        }
      }
    }

    return Number.isFinite(top) ? top : fallback;
  }
}
