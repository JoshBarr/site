import type { BufferGeometry } from "three/webgpu";

// The same indexed triangles the street material sees. A kerb can sit
// well above or below a separately sampled lane on a steep hillside.
interface Patch {
  geometry: BufferGeometry;
  faces: number[];
}

const cell = (x: number) => Math.floor(x / 12);
const key = (x: number, z: number) => x + z * 65536;

export class Asphalt {
  private cells = new Map<number, Patch[]>();

  add(geometry: BufferGeometry) {
    const bins = new Map<number, number[]>();

    const p = geometry.getAttribute("position"),
      index = geometry.index!.array;

    // Street tiles register at full detail before their first draw.
    // Exclude the alternative distant indices from collision queries.
    const count = Math.min(geometry.drawRange.count, index.length);

    for (let i = 0; i < count; i += 3) {
      const a = index[i],
        b = index[i + 1],
        c = index[i + 2];

      const x0 = cell(Math.min(p.getX(a), p.getX(b), p.getX(c)));
      const x1 = cell(Math.max(p.getX(a), p.getX(b), p.getX(c)));
      const z0 = cell(Math.min(p.getZ(a), p.getZ(b), p.getZ(c)));
      const z1 = cell(Math.max(p.getZ(a), p.getZ(b), p.getZ(c)));

      for (let x = x0; x <= x1; x++)
        for (let z = z0; z <= z1; z++) {
          const k = key(x, z);
          let faces = bins.get(k);

          if (!faces) bins.set(k, (faces = []));
          faces.push(i);
        }
    }

    for (const [k, faces] of bins) {
      const patches = this.cells.get(k) ?? [];
      patches.push({ geometry, faces });
      this.cells.set(k, patches);
    }

    geometry.addEventListener("dispose", () => {
      for (const k of bins.keys()) {
        const rest = this.cells.get(k)!.filter((p) => p.geometry !== geometry);

        if (rest.length) this.cells.set(k, rest);
        else this.cells.delete(k);
      }
    });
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

        if (det >= -1e-6) continue; // Skip deck sides and undersides.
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
