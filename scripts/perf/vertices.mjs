// How many triangles and vertices each pass sends, by material and by what
// in the scene wears it.
//
//   PORT=3000 node scripts/perf/vertices.mjs "<view query>"
//
// Counted at the GPU's own API, so it's what's drawn after culling and with
// every instance. `verts` is indices sent: a vertex shared by neighbouring
// triangles is usually shaded once for a few of them.
import { chromium } from "playwright-core";
import { replayScene } from "../shots/browser.mjs";

const { PORT = "3000", TOP = "30" } = process.env;

const view =
  process.argv[2] ??
  "cam=1749080,5426270,145,1748892,5426623,-16&t=2026-12-17T01:00:00Z&cloud=50&rain=0&wind=8,340";

const browser = await chromium.launch({
  executablePath:
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: false,
  args: ["--enable-unsafe-webgpu", "--window-position=-2400,0"],
});

try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 704 },
    deviceScaleFactor: 2,
  });

  await page.addInitScript(() => {
    const tally = (window.__tally = { on: false, rows: {} });
    const { beginRenderPass } = GPUCommandEncoder.prototype;
    const { createBuffer } = GPUDevice.prototype;
    const pass = GPURenderPassEncoder.prototype;

    // Indirect draws' arguments, as last written.
    const written = new WeakMap();
    const { writeBuffer } = GPUQueue.prototype;

    GPUDevice.prototype.createBuffer = function (d) {
      const buffer = createBuffer.call(this, d);

      if (d.usage & GPUBufferUsage.INDIRECT)
        written.set(buffer, new Uint8Array(d.size));

      return buffer;
    };

    GPUQueue.prototype.writeBuffer = function (b, at, data, from = 0, size) {
      const copy = written.get(b);

      if (copy) {
        const bytes = ArrayBuffer.isView(data)
          ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
          : new Uint8Array(data);

        const unit = data.BYTES_PER_ELEMENT ?? 1;
        const start = from * unit;
        copy.set(
          bytes.subarray(start, size ? start + size * unit : undefined),
          at
        );
      }

      return writeBuffer.call(this, b, at, data, from, size);
    };

    // three leaves its passes unnamed: go by what they draw to.
    const { createView } = GPUTexture.prototype;
    const viewed = new WeakMap();

    GPUTexture.prototype.createView = function (d) {
      const view = createView.call(this, d);
      viewed.set(view, this);

      return view;
    };

    const target = (v) => {
      const t = v && (viewed.get(v) ?? v);

      return t
        ? `${t.width}x${t.height} ${t.format}${t.sampleCount > 1 ? ` x${t.sampleCount}` : ""}`
        : "";
    };

    GPUCommandEncoder.prototype.beginRenderPass = function (d) {
      const encoder = beginRenderPass.call(this, d);
      encoder.__pass =
        target(d.colorAttachments[0]?.view) ||
        target(d.depthStencilAttachment?.view);

      return encoder;
    };

    const { setPipeline } = pass;

    pass.setPipeline = function (p) {
      this.__pipe = p.label;

      return setPipeline.call(this, p);
    };

    const add = (encoder, count, instances) => {
      if (!tally.on) return;
      const key = `${encoder.__pass}|${encoder.__pipe}`;
      const row = (tally.rows[key] ??= { draws: 0, verts: 0 });
      row.draws++;
      row.verts += count * instances;
    };

    for (const key of ["draw", "drawIndexed"]) {
      const was = pass[key];

      pass[key] = function (count, instances = 1, ...rest) {
        add(this, count, instances);

        return was.call(this, count, instances, ...rest);
      };
    }

    for (const key of ["drawIndirect", "drawIndexedIndirect"]) {
      const was = pass[key];

      pass[key] = function (buffer, offset) {
        const copy = written.get(buffer);

        if (copy) {
          const [count, instances] = new Uint32Array(copy.buffer, offset, 2);
          add(this, count, instances);
        } else add(this, NaN, 1);

        return was.call(this, buffer, offset);
      };
    }
  });

  await replayScene(page);
  await page.goto(`http://localhost:${PORT}/scene?${view}&cost`);
  await page.waitForFunction(
    () => document.querySelector('[role=status][data-settled][data-loads="0"]'),
    null,
    { timeout: 90000 }
  );
  await page.waitForTimeout(3000);

  const { rows, names, frames } = await page.evaluate(async () => {
    const tally = window.__tally;
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    await frame();
    tally.on = true;

    for (let i = 0; i < 32; i++) await frame();
    tally.on = false;

    // Pipelines are labelled with their material's number: what in the scene
    // wears it, by the names on the way down to it.
    const names = {};
    window.__cost.scene.traverse((o) => {
      for (const m of [o.material ?? []].flat()) {
        const path = [];

        for (let up = o; up.parent; up = up.parent)
          if (up.name) path.unshift(up.name);
        (names[m.id] ??= new Set()).add(path.join(" / ") || "(unnamed)");
      }
    });

    for (const id in names) names[id] = [...names[id]].slice(0, 2).join(", ");

    return { rows: tally.rows, names, frames: 32 };
  });

  const passes = {};

  const list = Object.entries(rows).map(([key, { draws, verts }]) => {
    const [pass, material] = key.split("|");
    const sum = (passes[pass] ??= { draws: 0, "k triangles": 0 });
    sum.draws += draws / frames;
    sum["k triangles"] += verts / frames / 3000;

    return {
      pass,
      material: material.replace(/renderPipeline_|NodeMaterial/g, ""),
      on: names[material.match(/\d+$/)] ?? "",
      draws: +(draws / frames).toFixed(1),
      "k triangles": +(verts / frames / 3000).toFixed(1),
    };
  });

  for (const sum of Object.values(passes))
    for (const key in sum) sum[key] = +sum[key].toFixed(1);

  console.table(passes);
  console.table(
    list.sort((a, b) => b["k triangles"] - a["k triangles"]).slice(0, +TOP)
  );
} finally {
  await browser.close();
}
