// Every GPU pass in one frame: its size, formats, what it loads and stores,
// and how much it draws. PORT=3000 EXTRA=dpr=2 node scripts/perf/passes.mjs night
import { chromium } from "playwright-core";
import { replayScene } from "../shots/browser.mjs";

const env = process.env;
const night = process.argv[2] !== "day";

const browser = await chromium.launch({
  executablePath:
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: false,
  args: ["--enable-unsafe-webgpu", "--window-position=-2400,0"],
});

function watch() {
  const made = new WeakMap();
  const views = new WeakMap();
  window.__log = null;
  const { createTexture } = GPUDevice.prototype;

  GPUDevice.prototype.createTexture = function (d) {
    const t = createTexture.call(this, d);
    made.set(t, d);

    return t;
  };

  const { createView } = GPUTexture.prototype;

  GPUTexture.prototype.createView = function (d) {
    const v = createView.call(this, d);
    views.set(v, { t: this, d });

    return v;
  };

  const name = (view) => {
    const { t } = views.get(view) ?? {};

    if (!t) return "?";

    return `${t.width}x${t.height}${t.depthOrArrayLayers > 1 ? `x${t.depthOrArrayLayers}` : ""} ${t.format}${t.sampleCount > 1 ? ` ${t.sampleCount}x` : ""}`;
  };

  const encoder = GPUCommandEncoder.prototype;
  const { beginRenderPass, beginComputePass, copyTextureToTexture } = encoder;

  const count = (pass, row) => {
    for (const k of [
      "draw",
      "drawIndexed",
      "drawIndirect",
      "drawIndexedIndirect",
      "dispatchWorkgroups",
      "executeBundles",
    ]) {
      if (!pass[k]) continue;
      const own = pass[k].bind(pass);

      pass[k] = (...a) => {
        row.draws++;

        if (k === "draw" || k === "drawIndexed")
          row.triangles += (a[0] * (a[1] ?? 1)) / 3;

        return own(...a);
      };
    }

    return pass;
  };

  encoder.beginRenderPass = function (d) {
    const pass = beginRenderPass.call(this, d);

    if (!window.__log) return pass;

    const row = {
      label: d.label ?? "",
      colour: d.colorAttachments
        .filter(Boolean)
        .map(
          (a) =>
            `${name(a.view)} ${a.loadOp}/${a.storeOp}${a.resolveTarget ? " →resolve" : ""}`
        )
        .join(" + "),
      depth: d.depthStencilAttachment
        ? `${name(d.depthStencilAttachment.view)} ${d.depthStencilAttachment.depthLoadOp ?? "ro"}/${d.depthStencilAttachment.depthStoreOp ?? "ro"}`
        : "",
      draws: 0,
      triangles: 0,
    };

    window.__log.push(row);

    return count(pass, row);
  };

  encoder.beginComputePass = function (d) {
    const pass = beginComputePass.call(this, d);

    if (!window.__log) return pass;

    const row = {
      label: "compute " + (d?.label ?? ""),
      colour: "",
      depth: "",
      draws: 0,
      triangles: 0,
    };

    window.__log.push(row);

    return count(pass, row);
  };

  encoder.copyTextureToTexture = function (a, b, s) {
    window.__log?.push({
      label: "copy",
      colour: `${a.texture.format} ${a.texture.sampleCount}x ${JSON.stringify(s)}`,
      depth: "",
      draws: 0,
      triangles: 0,
    });

    return copyTextureToTexture.call(this, a, b, s);
  };
}

try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 704 },
    deviceScaleFactor: 2,
  });

  const page = await context.newPage();
  await page.addInitScript(watch);
  await replayScene(page);

  const cam = env.CAM ?? "1748928,5426630,166,1748747,5426987,4";

  await page.goto(
    `http://localhost:${env.PORT ?? 3000}/scene?cam=${cam}&t=${night ? "2026-12-17T11:40:00Z" : "2026-11-10T00:00:00Z"}&cloud=50&rain=0&wind=8,340&cost&${env.EXTRA ?? ""}`
  );
  await page.waitForFunction(
    () =>
      window.__cost?.controls &&
      document.querySelector('[role=status][data-settled][data-loads="0"]'),
    null,
    { timeout: 90000 }
  );
  await page.waitForTimeout(1500);

  // A few frames with the camera turning, so nothing rests.
  const frames = await page.evaluate(async () => {
    const out = [];
    const { controls } = window.__cost;

    for (let i = 0; i < 4; i++) {
      controls.azimuthAngle += 0.004;
      window.__log = [];
      await new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(r))
      );
      out.push(window.__log);
    }

    window.__log = null;

    return out;
  });

  const last = frames.at(-1);

  for (const r of last)
    console.log(
      `${r.label.slice(0, 34).padEnd(34)} ${String(r.draws).padStart(5)} draws ${(r.triangles / 1000).toFixed(0).padStart(6)}k  ${r.colour}${r.depth ? `  | ${r.depth}` : ""}`
    );
} finally {
  await browser.close();
}
