// The shaders a view of the scene builds, as the GPU's given them.
//
//   PORT=3000 OUT=.cache/perf/wgsl node scripts/perf/shaders.mjs "<view query>"
//
// Writes each render pipeline's vertex and fragment WGSL to OUT, named by
// its material where the code says, and lists them by how much they hold:
// texture reads, branches and lines. A shader several times the length of
// what was written for it is one whose nodes were built more than once.
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import { replayScene } from "../shots/browser.mjs";

const { PORT = "3000", OUT = ".cache/perf/wgsl" } = process.env;

const view =
  process.argv[2] ??
  "cam=1749080,5426270,145,1748892,5426623,-16&t=2026-12-17T11:40:00Z&cloud=50&rain=0&wind=8,340&freeze";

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
    const code = new WeakMap();
    const made = (window.__pipelines = []);
    const proto = GPUDevice.prototype;
    const { createShaderModule } = proto;

    proto.createShaderModule = function (d) {
      const module = createShaderModule.call(this, d);
      code.set(module, d.code);

      return module;
    };

    for (const key of ["createRenderPipeline", "createRenderPipelineAsync"]) {
      const make = proto[key];

      proto[key] = function (d) {
        made.push({
          label: d.label ?? "",
          vertex: code.get(d.vertex.module),
          fragment: d.fragment ? code.get(d.fragment.module) : "",
          targets: (d.fragment?.targets ?? []).map((t) => t?.format),
          samples: d.multisample?.count ?? 1,
          depth: d.depthStencil?.format,
        });

        return make.call(this, d);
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

  const list = await page.evaluate(() => window.__pipelines);
  await mkdir(OUT, { recursive: true });
  const count = (text, re) => (text.match(re) ?? []).length;
  const seen = new Set();

  const rows = list.flatMap((p, i) => {
    const key = p.vertex + p.fragment;

    if (seen.has(key)) return [];
    seen.add(key);

    const name = `${String(i).padStart(3, "0")}-${p.label.replaceAll(/\W+/g, "_").slice(0, 50)}`;

    return [{ name, ...p }];
  });

  for (const { name, vertex, fragment } of rows) {
    await writeFile(`${OUT}/${name}.vert.wgsl`, vertex);

    if (fragment) await writeFile(`${OUT}/${name}.frag.wgsl`, fragment);
  }

  console.table(
    rows
      .map(({ name, vertex, fragment, samples, targets }) => ({
        name: name.slice(0, 46),
        samples,
        target: targets.join(",").slice(0, 24),
        lines: count(fragment, /\n/g),
        reads: count(fragment, /texture(Sample|Load|Gather)\w*\(/g),
        ifs: count(fragment, /\bif \(/g),
        vlines: count(vertex, /\n/g),
        vreads: count(vertex, /texture(Sample|Load|Gather)\w*\(/g),
      }))
      .toSorted((a, b) => b.lines - a.lines)
      .slice(0, 45)
  );
  console.log(rows.length, "pipelines in", OUT);
} finally {
  await browser.close();
}
