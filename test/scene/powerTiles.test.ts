import { readFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import { expect, it, vi } from "vitest";
import {
  CABLES,
  STRUCTURES,
  SPANS,
} from "../../scripts/cities/wellington/grid";
import { feeding, SUBSTATIONS } from "../../scripts/cities/wellington/feeding";
import { landed } from "../../scripts/cities/wellington/substations";
import { city } from "../../src/city";
import { readPack } from "../../src/components/scene/assets/modelPack";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";
import { WIRE_STRIDE } from "../../src/components/scene/power/grid";
import { layOut } from "../../src/components/scene/power/network";
import { powerStream } from "../../src/components/scene/power/Power";
import { readPage } from "../../src/components/scene/power/pool";
import type {
  PowerIndex,
  PowerRun,
} from "../../src/components/scene/power/tiles";

const root = "public/scenery/power/";

function pack<T>(key: string) {
  const bin = readFileSync(root + key + ".bin");

  return readPack<T>(new Uint8Array(brotliDecompressSync(bin)).buffer);
}

const models = pack<PowerIndex>("index");
const catalog = models.metadata;

it("keeps every tower, wire and cable once, with both ends connected across tile seams", () => {
  // The gantries that are modelled in the substations aren't drawn here too.
  const { structures, modelled } = landed(STRUCTURES);

  const { towers, wires, strung } = layOut(
    structures,
    SPANS,
    (e, n, h) => [e - city.origin[0], h * VERTICAL_SCALE, city.origin[1] - n],
    VERTICAL_SCALE
  );

  const fed = feeding(STRUCTURES, SPANS, SUBSTATIONS);
  expect(catalog.stations).toEqual(SUBSTATIONS.map((site) => site.code));
  expect(models.geometry("weights").getAttribute("shares").array).toEqual(
    fed.shares
  );
  const seen: number[] = [];
  const actual: string[] = [];
  let cables = 0;
  let cells = 0;
  const owners = new Map<number, string>();
  const endpoints: [string, number, number][] = [];

  for (const page of catalog.pages) {
    const data = readPage(pack<PowerRun[]>(page.key));

    for (const { kind, shape, cells: bounds } of data.runs) {
      cells += bounds.length;

      const count = bounds.reduce((n, cell) => {
        expect(cell.first).toBe(n);

        return n + cell.count;
      }, 0);

      if (kind === "cables") {
        expect(page.cable).toBe(true);
        expect(shape.getAttribute("start").count).toBe(count);
        cables += count;
        continue;
      }

      const ids = shape.getAttribute("source");
      expect(ids.count).toBe(count);

      for (let i = 0; i < count; i++) {
        const id = ids.getX(i);

        if (kind === "wires") {
          const b = ids.getY(i);
          endpoints.push([page.key, id, b]);

          const wire = ["start", "end", "hang"].flatMap((name) => {
            const { array, itemSize } = shape.getAttribute(name);

            return Array.from(array.subarray(i * itemSize, (i + 1) * itemSize));
          });

          actual.push(
            [id, b, ...wire, shape.getAttribute("carries").getZ(i)].join()
          );
        } else {
          seen.push(id);
          owners.set(id, page.key);
          const tower = towers[id];
          expect(kind).toBe(tower.kind);
          const at = shape.getAttribute("place");
          expect(Array.from(at.array.subarray(i * 4, i * 4 + 4))).toEqual(
            [...tower.position, tower.yaw].map(Math.fround)
          );
          expect(shape.getAttribute("stands").getZ(i)).toBe(fed.link[id]);
        }
      }
    }
  }

  expect(cells).toBe(catalog.cells);
  expect(modelled.size).toBeGreaterThan(20);
  expect(seen.sort((a, b) => a - b)).toEqual(
    towers.flatMap((_, i) => (modelled.has(i) ? [] : [i]))
  );
  expect(cables).toBe(CABLES.reduce((n, c) => n + c.length - 1, 0));
  expect(
    endpoints.some(
      ([key, a, b]) => owners.get(a) !== key || owners.get(b) !== key
    )
  ).toBe(true);

  const expected = Array.from(strung, (span, i) => {
    const [a, b] = SPANS[span];
    const wire = wires.subarray(i * WIRE_STRIDE, (i + 1) * WIRE_STRIDE);

    return [a, b, ...wire, fed.link[a] & fed.link[b]].join();
  });

  expect(actual.sort()).toEqual(expected.sort());
});

it("streams a single requested tile, refreshes live levels in place, then evicts it", async () => {
  const page = catalog.pages[0];

  const load = vi.fn(),
    update = vi.fn();

  const pool = { batches: [{ load, update }] };

  const request = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(
      async () =>
        new Response(
          new Uint8Array(
            brotliDecompressSync(readFileSync(root + page.key + ".bin"))
          )
        )
    );

  const stream = powerStream(catalog, "/test");
  const levels = new Float32Array(STRUCTURES.length);

  const tick = (now: number, want: boolean, current: Float32Array = levels) =>
    stream.update(
      now,
      (b) =>
        want && b.centre.x === page.centre[0] && b.centre.z === page.centre[2],
      pool,
      current
    );

  try {
    tick(0, false);
    expect(request).not.toHaveBeenCalled();
    tick(1, true);
    await vi.waitFor(() => {
      tick(2, true);
      expect(load).toHaveBeenCalledOnce();
    });
    expect(request).toHaveBeenCalledExactlyOnceWith(
      "/test/" + page.key + ".bin?v=" + page.revision,
      expect.anything()
    );
    expect(load.mock.calls[0][0].length).toBeGreaterThan(0);
    const next = levels.slice().fill(0.4);
    tick(100, false, next);
    expect(update).toHaveBeenLastCalledWith(next);
    expect(load).toHaveBeenCalledOnce();
    tick(10000, false, next);
    expect(load).toHaveBeenLastCalledWith([]);
    tick(10001, true);
    expect(request).toHaveBeenCalledTimes(2);
    stream.dispose();
    expect(request.mock.calls[1][1]?.signal?.aborted).toBe(true);
  } finally {
    stream.dispose();
    request.mockRestore();
  }
});
