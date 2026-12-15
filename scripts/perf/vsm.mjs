// Exercise the actual WebGPU page allocator and indirect draw in Chrome,
// without a dev server or any city assets. Run with node scripts/perf/vsm.mjs.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { build } from "vite";

// --full rebuilds touched pages. --split restores their cached depth.
const url = process.argv.includes("--world")
  ? "http://localhost/?vsm=world"
  : process.argv.includes("--split")
    ? "http://localhost/?vsm=split"
    : process.argv.includes("--full")
      ? "http://localhost/?vsm=full"
      : "http://localhost/";

globalThis.location = new URL(url);

const { BASE, CAPACITY, COUNT, FULL, LEVELS, PAGE, SIDE, SPLIT, WORLD } =
  await import("../../src/components/scene/vsm/pages.ts");

const [bundle] = await build({
  configFile: false,
  logLevel: "error",
  build: {
    write: false,
    lib: {
      entry: "src/components/scene/vsm/gpu.ts",
      name: "VSM",
      formats: ["iife"],
    },
  },
});

const browser = await chromium.launch({
  channel: "chrome",
  headless: false,
  args: ["--enable-unsafe-webgpu", "--window-position=-2400,0"],
});

try {
  const page = await browser.newPage();
  await page.route(url, (route) =>
    route.fulfill({ contentType: "text/html", body: "<!doctype html>" })
  );
  await page.goto(url);
  await page.addScriptTag({ content: bundle.output[0].code });

  const result = await page.evaluate(
    async ({ BASE, CAPACITY, COUNT, FULL, LEVELS, PAGE, SIDE, WORLD }) => {
      const adapter = await navigator.gpu.requestAdapter();
      const device = await adapter.requestDevice();
      device.pushErrorScope("validation");
      const gpu = window.VSM.createGpu(device);

      const storage = (size) =>
        device.createBuffer({
          size,
          usage:
            GPUBufferUsage.STORAGE |
            GPUBufferUsage.COPY_SRC |
            GPUBufferUsage.COPY_DST,
        });

      const pool = storage(CAPACITY * (PAGE * PAGE + Number(FULL)) * 4);
      const table = storage(COUNT * 16);

      // The feedback pass takes one sample at (2,2). Translate it to
      // a chosen cell, keeping its distance to the eye at level zero.
      const source = device.createTexture({
        size: [4, 4],
        format: "r32float",
        usage: GPUTextureUsage.TEXTURE_BINDING,
      });

      const transform = new Float32Array(44);

      for (const start of [0, 16]) {
        for (let i = 0; i < 4; i++) transform[start + i * 5] = 1;
      }

      const records = new Uint32Array(8);
      // Triangle at z=1, with three packed indices starting on a half-word.
      records.set([0, 19, 3, 0]);
      new Float32Array(records.buffer).set([0, 0, 7, 7], 4);
      const init = device.createCommandEncoder();
      const geometry = gpu.reserve(init, 1);
      device.queue.writeBuffer(
        geometry,
        0,
        new Float32Array([0, 0, 1, 7, 0, 1, 0, 7, 1])
      );
      device.queue.writeBuffer(geometry, 36, new Uint16Array([99, 0, 1, 2]));
      device.queue.submit([init.finish()]);
      let serial = 0;

      function request(x, y, reset = false, rect = [], level = 0) {
        const px = x * BASE * 2 ** level + 1;
        const py = (y % SIDE) * BASE * 2 ** level + 1;
        transform[12] = px - 0.25;
        transform[13] = py + 0.25;
        transform.set([px, py, level * 128], 32);
        new Uint32Array(transform.buffer, 144).set([
          1,
          rect.length / 4,
          ++serial,
        ]);
        gpu.update(device.createCommandEncoder(), {
          source,
          pool,
          table,
          transform,
          records,
          reset,
          invalid: new Float32Array(rect),
          added: reset ? 1 : 0,
          maxClusters: 1,
        });
      }

      async function read(buffer, offset, size) {
        const copy = device.createBuffer({
          size,
          usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
        });

        const encoder = device.createCommandEncoder();
        encoder.copyBufferToBuffer(buffer, offset, copy, 0, size);
        device.queue.submit([encoder.finish()]);
        await copy.mapAsync(GPUMapMode.READ);
        const values = Array.from(new Float32Array(copy.getMappedRange()));
        copy.destroy();

        return values;
      }

      request(0, 0, true);
      const cold = await gpu.inspect();
      const slot = (await read(table, 0, 16))[2];

      const depth = (
        await read(pool, 4 * (slot * PAGE * PAGE + 10 * PAGE + 10), 4)
      )[0];

      request(0, 0);
      const warm = await gpu.inspect();
      request(0, 0, false, [-1, 0, -0.01, 1]);
      const border = await gpu.inspect();
      request(-SIDE, 0);
      const wrapped = await read(table, 0, 16);

      for (let i = 0; i <= CAPACITY; i++)
        request(
          i % SIDE,
          Math.floor(i / SIDE),
          i === 0,
          [],
          Math.floor(i / (SIDE * SIDE))
        );
      const full = await gpu.inspect();
      const entries = await read(table, 0, COUNT * 16);

      const slots = entries.filter(
        (_, i) => i % 4 === 2 && entries[i + 1] === 1
      );

      request(0, 0, true);
      const reset = await gpu.inspect();
      let local;

      if (FULL) {
        // Keep a building cached, then simulate a closer moving caster
        // writing its depth and dirty bit. When it leaves, the page must
        // contain the building again, with no trace of the moving caster.
        transform.set([0, 0, BASE, 0], 40);
        request(0, 0, true);
        gpu.saveStatic();
        const address = LEVELS * SIDE * SIDE * 16;
        const id = (await read(table, address, 16))[2];
        request(0, 0);
        const cached = await gpu.inspect();
        const offset = 4 * (id * PAGE * PAGE + 10 * PAGE + 10);
        device.queue.writeBuffer(pool, offset, new Float32Array([0.9]));
        device.queue.writeBuffer(
          pool,
          4 * (CAPACITY * PAGE * PAGE + id),
          new Uint32Array([1])
        );
        const touched = await gpu.inspect();
        gpu.restoreStatic();
        request(0, 0);
        const restored = await gpu.inspect();
        // The allocator can place the rebuilt page in a different slot.
        const next = (await read(table, address, 16))[2];

        const sample = (
          await read(pool, 4 * (next * PAGE * PAGE + 10 * PAGE + 10), 4)
        )[0];

        let scroll;

        if (WORLD) {
          // Keep the receiver and the sun fixed. Scroll two pages west,
          // then force a wrapped address collision and return.
          transform.set([-2 * BASE, 0, BASE, 0], 40);
          request(0, 0);
          const overlap = await gpu.inspect();
          request(-2, 0);
          const west = await read(table, address + (SIDE - 2) * 16, 16);
          transform.set([0, 0, BASE, 0], 40);
          request(SIDE - 2, 0);
          const east = await read(table, address + (SIDE - 2) * 16, 16);
          request(0, 0);
          const returned = await gpu.inspect();
          scroll = { overlap, west, east, returned };
        }

        transform.set([0, 0, BASE * 2, 1], 40);
        request(0, 0);
        const refit = await gpu.inspect();
        local = { cached, touched, restored, sample, refit, scroll };
      }

      const error = (await device.popErrorScope())?.message;
      gpu.dispose();
      device.destroy();

      return {
        error,
        local,
        cold,
        warm,
        border,
        wrapped,
        depth,
        full,
        count: slots.length,
        unique: new Set(slots).size,
        reset,
      };
    },
    { BASE, CAPACITY, COUNT, FULL, LEVELS, PAGE, SIDE, WORLD }
  );

  assert.equal(result.error, undefined);
  assert.equal(result.cold.instances, 1);
  assert.ok(result.depth > 0.5);
  assert.equal(result.warm.hits, 1);
  assert.equal(result.warm.instances, 0);
  assert.equal(result.border.dirty, 1);
  assert.deepEqual(result.wrapped.slice(0, 2), [-SIDE, 0]);
  assert.equal(result.full.free, 0);
  assert.equal(result.full.dirty, 1);
  assert.equal(result.full.totalMissing, 0);
  assert.equal(result.full.overflows, 0);
  assert.equal(result.count, CAPACITY);
  assert.equal(result.unique, CAPACITY);
  assert.equal(result.reset.free, CAPACITY);

  if (FULL) {
    const { cached, touched, restored, sample, refit } = result.local;
    assert.equal(cached.localPages, 1);
    assert.equal(cached.hits, 1);
    assert.equal(touched.casterPages, 1);
    assert.equal(restored.dirty, SPLIT ? 0 : 1);

    if (SPLIT) {
      assert.equal(restored.instances, 0);
      assert.equal(restored.pagesDrawn, cached.pagesDrawn);
    }

    assert.equal(restored.casterPages, 0);
    assert.equal(sample, result.depth);
    assert.equal(refit.dirty, 1);

    if (WORLD) {
      const { overlap, west, east, returned } = result.local.scroll;
      assert.equal(overlap.hits, 1);
      assert.equal(overlap.dirty, 0);
      assert.equal(west[0], -2);
      assert.equal(east[0], SIDE - 2);
      assert.equal(returned.hits, 1);
      console.log("World page scrolling, signed wrap and re-entry passed.");
    }

    console.log("VSM local grid, caster removal and refit passed.");
  }

  console.log("VSM draw, reuse, gutter, wrap, eviction and reset passed.");
} finally {
  await browser.close();
}
