// What a frame costs the GPU on stretches of the flyover, flat out.
//
//   PORT=3000 node scripts/perf/meter.mjs [night] [day]
//   PORT=3201,3202 ROUNDS=6 node scripts/perf/meter.mjs night
//   VARIANTS=scripts/perf/meter-parts.mjs ONLY='^group' node scripts/perf/meter.mjs night
//
// At the display's rate the GPU slows its clock to fit the work, so its busy
// share hides small savings. Here the page's own frame loop is driven by
// hand: FRAMES of the flight run back to back in one task, moving camera and
// all, and the clock stops when the queue says the last is done. The GPU is
// never waiting for a refresh, so it runs at full speed and the figure is
// the time a frame takes it. The main thread's share is timed on its own.
//
// Each spot is flown a few times first to bring its tiles in. Ports are
// separate builds, each in a page of its own and measured in turn, round
// by round. 3000:interiors+finishes is the page with those switched off by
// ?off=. The pages not being measured are held still. VARIANTS is a module like cost.mjs's EXTRA: code run in the
// page with C = __cost that returns how to undo it, each measured between
// two spells with nothing changed. One that changes shaders has a name that
// starts "m:", and is given time to compile.
//
// Two pages of the same build can be 0.3 ms apart for as long as they're open,
// by where their memory fell, so measure less than that within one: with
// VARIANTS, or for a shader's rewrite with TWINS, a module like PATCHES. Each
// pipeline it changes is built both ways, and swapped as it's drawn with. An
// entry there can be { rules, label, has } for only the pipelines so labelled
// whose pixel shader has that in it, or { edit } for the body of a function of
// the shader's code that returns it changed.
//
// INIT is a script run in each page before its own, to try something at the
// WebGPU API: it can go by the page's ?off= to tell one port from another.
//
// PASSES=1 times each GPU pass of the frame, by leaving out what it draws.
// What reads it then reads nothing, and may do less for it: without the depth
// there are no clouds to march either.
//
// Env: SPOTS (names below, leg:frame, or easting/northing/height/yaw/pitch to
// fly ahead from there, by comma), FRAMES (16), LAPS (3), ROUNDS (3), WIDTH and
// HEIGHT in CSS pixels (1440 × 704), DPR (2, capped by the scene), OFF for
// ?off=, EXTRA for more of the query, OUT for a JSON file of every reading.
import { execSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { replayScene } from "../shots/browser.mjs";

const east = 1748000;
const north = 5428000;

// The flyover's route, as in flyover.mjs.
const route = [
  ["Runway", 3100, -6500, 70, 95, 10],
  ["Miramar", 3440, -4230, 220, 138, 15],
  ["Mt Victoria", 2100, -2300, 330, 148, 22],
  ["Te Aro", 1080, -1730, 145, 118, 22],
  ["CBD", 665, -628, 194, 89, 22],
  ["Quays", 1080, 48, 85, 124, 18],
  ["Rail yard", 1430, 1060, 115, 75, 15],
  ["Kaiwharawhara", 2260, 2270, 150, 62, 17],
  ["Ngauranga", 2440, 3410, 160, 40, 14],
  ["SH2", 4600, 4260, 160, 31, 16],
  ["Petone", 9430, 5750, 137, 46, 21],
  ["Hutt", 11600, 8820, 210, 115, 21],
  ["Belmont", 11300, 12040, 680, 154, 25],
  ["Porirua East", 8600, 16340, 390, 183, 20],
  ["Porirua", 5760, 17310, 260, 232, 17],
  ["Tawa", 4860, 12440, 540, 250, 18],
  ["Johnsonville", 3070, 6800, 565, 245, 17],
  ["Khandallah", 650, 3900, 580, 240, 15],
  ["Wilton", -1930, 830, 420, 213, 20],
  ["Karori", -3050, -120, 355, 280, 24],
  ["Zealandia", -3030, -2280, 485, 332, 23],
  ["Brooklyn", -1520, -3150, 455, 380, 19],
  ["Newtown", 790, -3230, 270, 350, 21],
  ["Lyall Bay", 2070, -5680, 220, 368, 18],
];

// Where the flight's slowest, and one that isn't: [leg, frame of 150].
const SPOTS = {
  runway: [0, 110],
  miramar: [1, 40],
  mtvic: [2, 70],
  tearo: [3, 55],
  cbd: [4, 40],
  johnsonville: [16, 100],
  brooklyn: [21, 40],
  petone: [10, 75],
};

const TIMES = {
  day: "2026-11-10T00:00:00Z",
  night: "2026-12-17T11:40:00Z",
};

const env = process.env;
const ports = (env.PORT ?? "3000").split(",");
const FRAMES = Number(env.FRAMES ?? 16);
const LAPS = Number(env.LAPS ?? 3);
const ROUNDS = Number(env.ROUNDS ?? 3);
const spots = (env.SPOTS ?? "miramar,tearo,johnsonville,brooklyn").split(",");
const only = env.ONLY ? new RegExp(env.ONLY, "i") : null;
const times = process.argv.slice(2);

/** A spot by its name, or as `leg:frame`. */
/** Where a spot is on the way from one place to the next. */
function spotAt(spot) {
  if (spot.includes("/")) {
    const [x, n, h, yaw, pitch] = spot.split("/").map(Number);
    const from = [spot, x - east, n - north, h, yaw, pitch];
    const rad = (yaw * Math.PI) / 180;

    const to = from
      .with(1, from[1] + 100 * Math.cos(rad))
      .with(2, from[2] + 100 * Math.sin(rad));

    return { from, to, frame: 0 };
  }

  const [leg, frame] = SPOTS[spot] ?? spot.split(":").map(Number);

  return { from: route[leg], to: route[(leg + 1) % route.length], frame };
}

if (!times.length) times.push("day", "night");

const variants = env.VARIANTS
  ? Object.entries(
      (await import(pathToFileURL(resolve(env.VARIANTS)).href)).default
    ).filter(([name]) => !only || only.test(name))
  : [];

const { default: twins = {}, only: twinned = "" } = env.TWINS
  ? await import(pathToFileURL(resolve(env.TWINS)).href)
  : {};

for (const name of Object.keys(twins)) {
  if (only && !only.test(name)) continue;
  variants.push([
    name,
    `__twin.on=${JSON.stringify(name)};return()=>{__twin.on=null}`,
  ]);
}

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

// Rewrites of the shaders as they're made: PATCHES is a module of
// { name: [[pattern, replacement], ...] }, asked for by a port's third part,
// 3000::name. Its `only`, if it has one, is text a shader has to hold.
const { default: patches = {}, only: patched = "" } = env.PATCHES
  ? await import(pathToFileURL(resolve(env.PATCHES)).href)
  : {};

const median = (list) => {
  const sorted = list.toSorted((a, b) => a - b);
  const half = sorted.length >> 1;

  return sorted.length % 2
    ? sorted[half]
    : (sorted[half - 1] + sorted[half]) / 2;
};

/** The median's likely error, from the spread about it. */
const error = (list) => {
  if (list.length < 2) return NaN;
  const m = median(list);

  return (
    (1.4826 * median(list.map((v) => Math.abs(v - m)))) / Math.sqrt(list.length)
  );
};

/** Takes over the page's animation frames, once asked. */
function takeFrames() {
  const native = window.requestAnimationFrame.bind(window);
  const drop = window.cancelAnimationFrame.bind(window);
  let waiting = new Map();
  let next = 1e9;

  window.__frames = {
    held: false,
    native,
    /** Runs one frame of the page at time `t`. */
    step(t) {
      const due = waiting;
      waiting = new Map();

      for (const callback of due.values()) callback(t);
    },
    release() {
      this.held = false;
      const due = waiting;
      waiting = new Map();

      for (const callback of due.values()) native(callback);
    },
  };

  window.requestAnimationFrame = (callback) => {
    if (!window.__frames.held) return native(callback);
    waiting.set(++next, callback);

    return next;
  };

  window.cancelAnimationFrame = (id) => {
    if (!waiting.delete(id)) drop(id);
  };
}

/** In the page: rewrites the shaders that match, and says how many did. */
function patchShaders({ rules, only }) {
  const { createShaderModule } = GPUDevice.prototype;
  window.__patched = 0;

  GPUDevice.prototype.createShaderModule = function (d) {
    let { code } = d;

    for (const [pattern, to] of code.includes(only) ? rules : [])
      code = code.replaceAll(new RegExp(pattern, "g"), to);

    if (code !== d.code) window.__patched++;

    return createShaderModule.call(this, { ...d, code });
  };
}

/** In the page: builds each pipeline the rules change both ways. */
function twinShaders({ all, only }) {
  const codes = new WeakMap();
  const pipelines = new WeakMap();
  window.__twin = { on: null, made: {} };
  const device = GPUDevice.prototype;
  const { createShaderModule } = device;

  device.createShaderModule = function (d) {
    const module = createShaderModule.call(this, d);

    if (d.code.includes(only))
      codes.set(module, { d: { label: d.label, code: d.code }, changed: {} });

    return module;
  };

  // three fills in one descriptor over and over, and empties it as soon as
  // it has asked for the pipeline.
  const copy = (of) => {
    if (Array.isArray(of)) return of.map(copy);

    if (!(of instanceof Object) || String(of).startsWith("[object GPU"))
      return of;
    const made = {};

    for (const key in of) made[key] = copy(of[key]);

    return made;
  };

  /** A shader with a change's rules applied, or null if none of them do. */
  const changed = (gpu, module, name) => {
    const own = codes.get(module);

    if (!own) return null;

    if (own.changed[name] === undefined) {
      const { edit, rules = edit ? [] : all[name] } = all[name];
      let { code } = own.d;

      for (const [pattern, to] of rules)
        code = code.replaceAll(new RegExp(pattern, "g"), to);

      if (edit) code = new Function("code", edit)(code);

      own.changed[name] =
        code === own.d.code
          ? null
          : createShaderModule.call(gpu, { ...own.d, code });
    }

    return own.changed[name];
  };

  const twin = (gpu, from, d, pipeline) => {
    const made = {};

    const drawn = codes.get((d.fragment ?? d.compute)?.module)?.d.code ?? "";

    for (const [name, { label, has }] of Object.entries(all)) {
      if (label && !new RegExp(label).test(d.label)) continue;

      if (has && !new RegExp(has).test(drawn)) continue;
      const other = { ...d };
      let differs = false;

      for (const s of ["vertex", "fragment", "compute"]) {
        const module = d[s] && changed(gpu, d[s].module, name);

        if (!module) continue;
        other[s] = { ...d[s], module };
        differs = true;
      }

      if (!differs) continue;
      made[name] = from(other);
      window.__twin.made[name] = (window.__twin.made[name] ?? 0) + 1;
    }

    pipelines.set(pipeline, made);

    return pipeline;
  };

  for (const kind of ["createRenderPipeline", "createComputePipeline"]) {
    const own = device[kind];
    const later = device[`${kind}Async`];

    device[kind] = function (d) {
      return twin(this, (o) => own.call(this, o), copy(d), own.call(this, d));
    };

    device[`${kind}Async`] = async function (d) {
      const kept = copy(d);
      const made = await later.call(this, d);

      return twin(this, (o) => own.call(this, o), kept, made);
    };
  }

  for (const { prototype } of [GPURenderPassEncoder, GPUComputePassEncoder]) {
    const { setPipeline } = prototype;

    prototype.setPipeline = function (p) {
      const { on } = window.__twin;

      return setPipeline.call(this, (on && pipelines.get(p)?.[on]) || p);
    };
  }
}

/** In the page: names each pass, and can leave out what one draws. */
function trackPasses() {
  const textures = new WeakMap();
  const views = new WeakMap();
  const labels = new WeakMap();
  const names = new WeakMap();
  const sizes = new WeakMap();
  const passes = (window.__passes = { skip: null, seen: null });

  const wrap = (proto, method, after) => {
    const own = proto[method];
    proto[method] = function (...a) {
      return after.call(this, own.apply(this, a), a);
    };
  };

  wrap(GPUDevice.prototype, "createShaderModule", (m, [d]) => {
    sizes.set(m, d.code.length);

    return m;
  });
  wrap(GPUDevice.prototype, "createTexture", (t, [d]) => {
    const { width, height } = t;
    textures.set(t, `${width}x${height} ${d.format}`);

    return t;
  });
  wrap(GPUTexture.prototype, "createView", function (v) {
    views.set(v, textures.get(this) ?? `canvas ${this.width}x${this.height}`);

    return v;
  });

  for (const kind of ["createRenderPipeline", "createComputePipeline"]) {
    const name = ({ label, compute }) =>
      compute
        ? `${sizes.get(compute.module)} characters long`
        : (label ?? "").replace("renderPipeline_", "");

    wrap(GPUDevice.prototype, kind, (p, [d]) => {
      labels.set(p, name(d));

      return p;
    });
    const later = GPUDevice.prototype[`${kind}Async`];

    GPUDevice.prototype[`${kind}Async`] = async function (d) {
      const label = name(d);
      const p = await later.call(this, d);
      labels.set(p, label);

      return p;
    };
  }

  wrap(GPUCommandEncoder.prototype, "beginRenderPass", (e, [d]) => {
    const first = [...d.colorAttachments][0] ?? d.depthStencilAttachment;
    names.set(e, { target: views.get(first.view) ?? "canvas" });

    return e;
  });
  wrap(GPUCommandEncoder.prototype, "beginComputePass", (e) => {
    names.set(e, { target: "compute" });

    return e;
  });

  for (const { prototype } of [GPURenderPassEncoder, GPUComputePassEncoder]) {
    const { setPipeline } = prototype;

    prototype.setPipeline = function (p) {
      const pass = names.get(this);

      if (pass && !pass.name) {
        // The scene's passes start with whatever's nearest.
        const label = labels.get(p) ?? "";
        const many = /Background|Shadow/.test(label);
        pass.name = many ? pass.target : `${pass.target} ${label}`;

        if (passes.seen) passes.seen[pass.name] = 1;
      }

      return setPipeline.call(this, p);
    };

    for (const method of [
      "draw",
      "drawIndexed",
      "drawIndirect",
      "drawIndexedIndirect",
      "dispatchWorkgroups",
    ]) {
      const own = prototype[method];

      if (!own) continue;

      prototype[method] = function (...a) {
        const { skip } = passes;

        if (skip === null || names.get(this)?.name !== skip) own.apply(this, a);
      };
    }
  }
}

/** In the page: `laps` flights over a spot, each timed to the GPU's finish. */
async function fly({ from, to, frame, frames, laps }) {
  const { controls, renderer, scenePass } = window.__cost;
  const { queue } = renderer.backend.device;
  const clock = window.__frames;
  const lerp = (a, b, t) => a + (b - a) * t;
  const turn = ((to[4] - from[4] + 540) % 360) - 180;
  const readings = [];
  let t = (window.__meterTime ??= performance.now());

  const aim = (f) => {
    const s = f / 150;
    const x = lerp(from[1], to[1], s);
    const z = -lerp(from[2], to[2], s);
    const y = lerp(from[3], to[3], s);
    const yaw = ((from[4] + turn * s) * Math.PI) / 180;
    const pitch = (lerp(from[5], to[5], s) * Math.PI) / 180;
    const distance = Math.max(100, y * 2.7);

    controls.setLookAt(
      x,
      y,
      z,
      x + distance * Math.cos(yaw),
      y - distance * Math.tan(pitch),
      z - distance * Math.sin(yaw),
      false
    );
  };

  // Let the frame in flight finish, then nothing draws but what's asked for.
  clock.held = true;
  await new Promise(clock.native);
  await new Promise(clock.native);

  for (let lap = 0; lap < laps; lap++) {
    await queue.onSubmittedWorkDone();
    const start = performance.now();

    for (let i = 0; i < frames; i++) {
      aim(frame - frames / 2 + i);
      t += 1000 / 60;
      clock.step(t);
    }

    const sent = performance.now();
    await queue.onSubmittedWorkDone();
    const done = performance.now();

    readings.push({
      gpu: (done - start) / frames,
      cpu: (sent - start) / frames,
    });
    // Arrivals, workers and the canvas get a turn between flights.
    await new Promise((r) => setTimeout(r, 30));
  }

  window.__meterTime = t;

  return {
    readings,
    scale: scenePass.getResolutionScale(),
    size: [renderer.domElement.width, renderer.domElement.height],
  };
}

const camera = ([, x, n, h, yaw, pitch]) => {
  const rad = Math.PI / 180;

  return [
    east + x,
    north + n,
    h,
    east + x + 400 * Math.cos(yaw * rad),
    north + n + 400 * Math.sin(yaw * rad),
    h - 400 * Math.tan(pitch * rad),
  ].join(",");
};

const busy = execSync(
  "ps -axo pcpu,comm -r | grep -v WindowServer | sed -n 2,3p"
)
  .toString()
  .replaceAll(/\/\S*\//g, "")
  .replaceAll(/\s+/g, " ");

console.log("Busiest processes before:", busy);

const browser = await chromium.launch({
  executablePath:
    env.CHROME ??
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: false,
  args: [
    "--enable-unsafe-webgpu",
    "--window-position=-2400,0",
    "--disable-backgrounding-occluded-windows",
    "--disable-renderer-backgrounding",
  ],
});

const log = [];

try {
  for (const time of times) {
    const pages = [];

    for (const spec of ports) {
      const [port, off = env.OFF ?? "", patch] = spec.split(":");

      const context = await browser.newContext({
        viewport: {
          width: Number(env.WIDTH ?? 1440),
          height: Number(env.HEIGHT ?? 704),
        },
        deviceScaleFactor: Number(env.DPR ?? 2),
      });

      const page = await context.newPage();

      page.on("pageerror", (e) =>
        console.log("page error", e.message.slice(0, 200))
      );
      page.on("console", (m) => {
        if (m.type() === "error" && /WebGPU|THREE|WGSL/.test(m.text()))
          console.log("console", port, m.text().slice(0, 300));
      });

      await page.addInitScript(takeFrames);

      if (env.INIT) await page.addInitScript({ path: env.INIT });

      if (patch)
        await page.addInitScript(patchShaders, {
          rules: patches[patch],
          only: patched,
        });

      if (env.PASSES) await page.addInitScript(trackPasses);

      if (env.TWINS)
        await page.addInitScript(twinShaders, { all: twins, only: twinned });

      if (env.LIVEAPI !== "1") await replayScene(page);

      const query = [
        `cam=${camera(spotAt(spots[0]).from)}`,
        `t=${TIMES[time] ?? time}`,
        "cloud=50&rain=0&wind=8,340&cost",
        off ? `off=${off.replaceAll("+", ",")}` : "",
        env.EXTRA ?? "",
      ]
        .filter(Boolean)
        .join("&");

      await page.goto(`http://localhost:${port}/scene?${query}`, {
        timeout: 60000,
      });
      await page.waitForFunction(
        () =>
          window.__cost?.controls &&
          document.querySelector('[role=status][data-settled][data-loads="0"]'),
        null,
        { timeout: 90000 }
      );
      await page.waitForTimeout(1500);

      const count = await page.evaluate(() => {
        window.__frames.held = true;

        return window.__patched;
      });

      if (env.TWINS)
        console.log(
          "pipelines twinned:",
          await page.evaluate(() => JSON.stringify(window.__twin.made))
        );

      if (patch) console.log(`${spec}: ${count} shaders patched`);
      pages.push({ port: spec, page });
    }

    for (const spot of spots) {
      const { from, to, frame } = spotAt(spot);

      const run = (page, laps, frames = FRAMES) =>
        page.evaluate(fly, {
          from,
          to,
          frame,
          frames,
          laps,
          east,
          north,
        });

      const settle = async (page) => {
        await page.evaluate(
          () =>
            new Promise((done) => {
              const from = performance.now();
              window.__frames.release();

              const finish = () => {
                window.__frames.held = true;
                done();
              };

              let quiet = 0;

              const look = () => {
                const loads = document
                  .querySelector("[role=status][data-loads]")
                  ?.getAttribute("data-loads");

                quiet = loads === "0" ? quiet + 1 : 0;

                if (quiet > 25 || performance.now() - from > 15000) finish();
                else window.__frames.native(look);
              };

              look();
            })
        );
      };

      // Bring in the spot's tiles and shaders, then let the page breathe.
      for (const { page } of pages) {
        await page.bringToFront();

        for (let i = 0; i < 2; i++) {
          await run(page, 1);
          await settle(page);
        }
      }

      if (env.PASSES) {
        const [{ page }] = pages;
        await page.evaluate(() => (window.__passes.seen = {}));
        await run(page, 1);

        for (const name of await page.evaluate(() =>
          Object.keys(window.__passes.seen)
        )) {
          if (only && !only.test(name)) continue;

          if (variants.some(([other]) => other === name)) continue;
          variants.push([
            name,
            `__passes.skip=${JSON.stringify(name)};return()=>{__passes.skip=null}`,
          ]);
        }
      }

      const totals = pages.map(() => ({ gpu: [], cpu: [] }));
      const changes = new Map(variants.map(([name]) => [name, []]));
      let size;

      for (let round = 0; round < ROUNDS; round++) {
        const order = [...pages.keys()];

        if (round % 2) order.reverse();

        for (const i of order) {
          const { page } = pages[i];

          if (pages.length > 1) await page.bringToFront();

          const read = async () => {
            // The first flight after a change of page or variant is let go.
            const result = await run(page, LAPS);
            size = result.size;

            return {
              gpu: median(result.readings.slice(1).map((r) => r.gpu)),
              cpu: median(result.readings.slice(1).map((r) => r.cpu)),
            };
          };

          let before = await read();
          totals[i].gpu.push(before.gpu);
          totals[i].cpu.push(before.cpu);

          const list = round % 2 ? variants.toReversed() : variants;

          for (const [name, code] of list) {
            const applied = await page.evaluate((code) => {
              const undo = new Function("C", code)(window.__cost);
              window.__undo = undo;

              return undo !== null;
            }, code);

            if (!applied) continue;

            const compile = async () => {
              if (!name.startsWith("m:")) return;
              await run(page, 1);
              await settle(page);
            };

            await compile();
            const off = await read();
            await page.evaluate(() => window.__undo());
            await compile();
            const after = await read();
            totals[i].gpu.push(after.gpu);
            totals[i].cpu.push(after.cpu);
            changes.get(name).push({
              gpu: (before.gpu + after.gpu) / 2 - off.gpu,
              cpu: (before.cpu + after.cpu) / 2 - off.cpu,
            });
            before = after;
          }
        }
      }

      const figures = pages.map(({ port }, i) => {
        const { gpu, cpu } = totals[i];

        const row = {
          time,
          spot,
          port,
          gpu: median(gpu),
          se: error(gpu),
          cpu: median(cpu),
          all: gpu,
        };

        log.push(row);

        return `${port}: ${row.gpu.toFixed(2)} ±${row.se.toFixed(2)} ms (sent in ${row.cpu.toFixed(1)})`;
      });

      if (pages.length > 1) {
        // Round by round, so drift in the machine falls out.
        for (let i = 1; i < pages.length; i++) {
          const saved = totals[0].gpu.map((v, r) => v - totals[i].gpu[r]);
          figures.push(
            `${ports[i]} saves ${median(saved).toFixed(2)} ±${error(saved).toFixed(2)}`
          );
        }
      }

      console.log(
        `${time} ${spot} ${size.join("x")}  ${figures.join("  |  ")}`
      );

      for (const [name, list] of [...changes].sort(
        (a, b) =>
          median(b[1].map((r) => r.gpu).concat(b[1].length ? [] : [0])) -
          median(a[1].map((r) => r.gpu).concat(a[1].length ? [] : [0]))
      )) {
        if (!list.length) continue;
        const gpu = list.map((r) => r.gpu);
        const cpu = list.map((r) => r.cpu);
        log.push({
          time,
          spot,
          variant: name,
          gpu: median(gpu),
          se: error(gpu),
          cpu: mean(cpu),
        });
        console.log(
          `   ${name.padEnd(30)} ${median(gpu).toFixed(2).padStart(6)} ±${error(gpu).toFixed(2)}   cpu ${median(cpu).toFixed(2)}`
        );
      }
    }

    for (const { page } of pages) await page.context().close();
  }
} finally {
  await browser.close();
}

if (env.OUT) {
  await mkdir(dirname(env.OUT), { recursive: true });
  await writeFile(env.OUT, JSON.stringify(log, null, 2));
}
