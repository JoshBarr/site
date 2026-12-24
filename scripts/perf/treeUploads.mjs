// PORT=3000 node scripts/perf/treeUploads.mjs
// Record the near meshes on a short walk. Compare hashes across builds.
// The readout itself touches every instance, so don't use this for timings.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { checkPage, replayScene } from "../shots/browser.mjs";

const output = process.env.OUT ?? ".cache/perf/tree-uploads.json";

const query =
  "cam=1750130,5427020,150,1750250,5426900,128&t=2026-11-10T00:00:00Z&cloud=0&rain=0&wind=8,340&freeze&cost";

await checkPage(
  { width: 1280, height: 800, deviceScaleFactor: 1 },
  async (page, url) => {
    await replayScene(page);
    await page.goto(url + "/scene?" + query);
    await page.waitForFunction(
      () =>
        window.__cost?.controls &&
        document.querySelector('[role=status][data-settled][data-loads="0"]'),
      null,
      { timeout: 90000 }
    );
    await page.waitForTimeout(3300);

    const result = await page.evaluate(async () => {
      const { controls, camera, scene, renderer } = window.__cost;
      const from = camera.position.clone();
      const group = scene.getObjectByName("near trees");
      const { queue } = renderer.backend.device;
      const write = queue.writeBuffer;
      const pending = new WeakMap();
      const hashes = [];

      let bytes = 0,
        writes = 0,
        shown = 0;

      // Three can wrap a Uint16Array in a byte view for alignment. Match
      // the underlying buffer, including when a growing mesh replaces it.
      queue.writeBuffer = function (...args) {
        const [, , data, offset = 0, size] = args;
        const buffer = data.buffer ?? data;
        const unit = data.BYTES_PER_ELEMENT ?? 1;
        const count = pending.get(buffer) ?? { bytes: 0, writes: 0 };
        count.bytes +=
          size === undefined ? data.byteLength - offset * unit : size * unit;
        count.writes++;
        pending.set(buffer, count);

        return write.apply(this, args);
      };

      try {
        for (let i = 0; i < 100; i++) {
          const x = from.x + i * 0.5;
          const t = i * 0.014 - 0.78;
          controls.setLookAt(
            x,
            from.y,
            from.z,
            x + 120 * Math.cos(t),
            from.y - 22,
            from.z + 120 * Math.sin(t),
            false
          );
          await new Promise(requestAnimationFrame);
          let hash = 1;

          for (const mesh of group.children) {
            const { attributes, instanceCount } = mesh.geometry;

            if (mesh.visible) shown += instanceCount;

            for (const name of ["tree", "treeRandom", "treeTile"]) {
              const { array, itemSize } = attributes[name];
              const count = pending.get(array.buffer);

              if (count) {
                bytes += count.bytes;
                writes += count.writes;
                pending.delete(array.buffer);
              }

              if (!mesh.visible) continue;

              const words = new Uint32Array(
                array.buffer,
                array.byteOffset,
                (instanceCount * itemSize * array.BYTES_PER_ELEMENT) / 4
              );

              for (const word of words) hash = (Math.imul(31, hash) + word) | 0;
            }
          }

          hashes.push(hash);
        }
      } finally {
        queue.writeBuffer = write;
      }

      if (!shown || !writes) throw Error("No near tree uploads captured");

      return { bytes, writes, shown, hashes };
    });

    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, JSON.stringify(result, null, 2) + "\n");
    console.log(
      output,
      result.bytes,
      "bytes",
      result.writes,
      "writes",
      result.shown,
      "instances"
    );
  }
);
