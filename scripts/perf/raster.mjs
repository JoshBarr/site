// Runs in a throwaway browser page only. Keep the original WGSL and
// layouts so the probe can use the exact same uniforms and bind groups.
export function capture() {
  const proto = GPUDevice.prototype;
  const modules = new WeakMap();
  const pipelines = new WeakMap();
  const native = window.requestAnimationFrame.bind(window);
  const create = proto.createShaderModule;
  proto.createShaderModule = function (d) {
    const module = create.call(this, d);
    modules.set(module, d.code);

    return module;
  };

  for (const op of ["createRenderPipeline", "createRenderPipelineAsync"]) {
    const make = proto[op];
    proto[op] = function (d) {
      // Three resets its descriptor (including the nested multisample state)
      // immediately after handing it to the device.
      const descriptor = {
        ...d,
        multisample: { ...d.multisample },
        vertex: { ...d.vertex },
        fragment: d.fragment && { ...d.fragment },
      };

      const result = make.call(this, d);
      const save = (p) => pipelines.set(p, descriptor);

      if (result.then) result.then(save, () => {});
      else save(result);

      return result;
    };
  }

  const views = new WeakMap();
  const view = GPUTexture.prototype.createView;
  GPUTexture.prototype.createView = function (d) {
    const v = view.call(this, d);
    views.set(v, { texture: this, level: d?.baseMipLevel ?? 0 });

    return v;
  };

  const passes = [];
  const begin = GPUCommandEncoder.prototype.beginRenderPass;
  GPUCommandEncoder.prototype.beginRenderPass = function (d) {
    if (window.__raster.recording) {
      const attachments = [];

      function attachment(v, load, store) {
        if (!v) return;
        const { texture: t, level } = views.get(v);
        const format = t.format;

        const bytes = {
          rgba16float: 8,
          rgba32float: 16,
          rgba8unorm: 4,
          "rgba8unorm-srgb": 4,
          bgra8unorm: 4,
          "bgra8unorm-srgb": 4,
          rg16float: 4,
          r32float: 4,
          depth32float: 4,
          depth24plus: 4,
          r16float: 2,
          r8unorm: 1,
        }[format];

        const width = Math.max(1, t.width >> level),
          height = Math.max(1, t.height >> level);

        attachments.push({
          name: t.label,
          format,
          width,
          height,
          samples: t.sampleCount,
          load,
          store,
          bytes: bytes ? width * height * bytes * t.sampleCount : null,
        });
      }

      for (const a of d.colorAttachments) {
        if (!a) continue;
        attachment(a.view, a.loadOp, a.storeOp);
        attachment(a.resolveTarget, "resolve", "store");
      }

      const z = d.depthStencilAttachment;

      if (z) attachment(z.view, z.depthLoadOp, z.depthStoreOp);
      passes.push({ name: d.label, attachments });
    }

    return begin.call(this, d);
  };

  window.__raster = { modules, pipelines, passes };
  window.requestAnimationFrame = (fn) =>
    native((t) => {
      if (!window.__raster.held) fn(t);
    });
}

export async function profile({ code: visibilityCode, rounds, cards }) {
  const { renderer, scenePass, scene } = window.__cost;
  const { backend } = renderer;
  const { device } = backend;
  const { modules, pipelines } = window.__raster;
  const target = scenePass.renderTarget;
  const { width, height } = target;
  const draws = [];
  const original = backend._draw;

  if (!original) throw Error("This probe expects Three's WebGPU backend");
  const sets = () => ({ attributes: [], bindingGroups: [] });

  const methods = [
    "setPipeline",
    "setBindGroup",
    "setVertexBuffer",
    "setIndexBuffer",
    "draw",
    "drawIndexed",
    "drawIndirect",
    "drawIndexedIndirect",
  ];

  backend._draw = function (...args) {
    const [ro, , , pipeline] = args;

    if (ro.context.renderTarget === target) {
      const desc = pipelines.get(pipeline);

      if (!desc) throw Error("Camera pipeline missing from capture");
      const g = ro.object.geometry;
      const a = g.attributes;
      let root = ro.object;

      while (root.parent && root.parent !== scene) root = root.parent;

      const family = a.tileA
        ? "ground"
        : a.tree && a.corner
          ? "cards"
          : a.treeRandom
            ? "near trees"
            : a.extra && g.indirect
              ? "buildings"
              : root.name || "other";

      const commands = [];

      const recorder = Object.fromEntries(
        methods.map((op) => [op, (...params) => commands.push([op, params])])
      );

      // Ask Three for a self-contained draw without touching its live state.
      const copy = args.slice();
      copy[1] = { update() {} };
      copy[7] = recorder;
      copy[8] = sets();
      original.apply(this, copy);
      draws.push({
        desc,
        pipeline,
        g,
        family,
        commands,
        clear: ro.context.clearDepthValue,
      });
    }

    return original.apply(this, args);
  };

  window.__raster.recording = true;
  await new Promise(requestAnimationFrame);
  window.__raster.recording = false;
  backend._draw = original;
  window.__raster.held = true;
  await device.queue.onSubmittedWorkDone();

  const opaque = draws.filter(
    (d) =>
      d.desc.depthStencil?.depthWriteEnabled &&
      !d.desc.fragment.targets[0].blend
  );

  const ground = opaque.find((d) => d.family === "ground");

  if (!ground) throw Error("No ground in " + draws.length + " camera draws");
  const { desc, clear } = ground;
  const samples = desc.multisample?.count ?? 1;

  if (desc.fragment.targets[0].format !== "rgba16float")
    throw Error("Expected the HDR colour target");
  const size = [width, height];
  const format = "rgba16float";
  const usage = GPUTextureUsage.RENDER_ATTACHMENT;

  const depth = device.createTexture({
    size,
    sampleCount: samples,
    format: desc.depthStencil.format,
    usage: usage | GPUTextureUsage.TEXTURE_BINDING,
  });

  const color = device.createTexture({
    size,
    format,
    usage,
    sampleCount: samples,
  });

  const result = device.createTexture({
    size,
    format,
    usage: usage | GPUTextureUsage.COPY_SRC,
  });

  const bytesPerRow = Math.ceil((width * 8) / 256) * 256;

  const readback = device.createBuffer({
    size: bytesPerRow * height,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
  });

  const add = { srcFactor: "one", dstFactor: "one", operation: "add" };
  const probes = new Map();

  const selected = opaque.filter((d) =>
    ["ground", "buildings", "cards", "near trees"].includes(d.family)
  );

  const families = [...new Set(selected.map((d) => d.family))];
  device.pushErrorScope("validation");

  for (const { pipeline, desc: d } of selected) {
    if (probes.has(pipeline)) continue;

    if (d.multisample.alphaToCoverageEnabled || d.fragment.targets.length !== 1)
      throw Error("Expected a single target with explicit cutouts");
    const src = modules.get(d.fragment.module);

    if (!src.includes("output.color =") || !src.includes("return output;"))
      throw Error("Unrecognised fragment output in " + pipeline.label);

    // Logical calls on the executed path, including loops. A gather counts
    // once. Do not confuse this with hardware memory transactions.
    const code = src
      .replace(
        "var<private> output",
        "var<private> fetchCount: f32;\nvar<private> output"
      )
      .split("\n")
      .map((line) => {
        const reads =
          line.match(/\btexture(?:Load|Gather\w*|Sample\w*)\s*\(/g)?.length ??
          0;

        if (reads && !line.trimEnd().endsWith(";"))
          throw Error("Unsupported texture expression: " + line);

        return reads ? "fetchCount += " + reads + ".0; " + line : line;
      })
      .join("\n")
      .replaceAll(
        "discard;",
        "output.color = vec4<f32>(1,0,fetchCount,0); return output;"
      )
      .replace(
        /return output;\s*}\s*$/,
        "output.color = vec4<f32>(1,1,fetchCount,1); return output; }"
      );

    if (!code.includes("vec4<f32>(1,1,fetchCount,1)"))
      throw Error("Missing counter output");

    const fragment = {
      ...d.fragment,
      module: device.createShaderModule({ code }),
      targets: [{ format, blend: { color: add, alpha: add } }],
    };

    const info = await fragment.module.getCompilationInfo();

    for (const msg of info.messages)
      if (msg.type === "error")
        throw Error(
          pipeline.label +
            " " +
            msg.message +
            " at " +
            code.split("\n")[msg.lineNum - 1]
        );

    const create = (depthCompare) =>
      device.createRenderPipelineAsync({
        ...d,
        fragment,
        multisample: { ...d.multisample, alphaToCoverageEnabled: false },
        depthStencil: {
          ...d.depthStencil,
          depthCompare,
          depthWriteEnabled: false,
        },
      });

    probes.set(pipeline, {
      all: await create("always"),
      equal: await create("equal"),
    });
  }

  function replay(encoder, list, mode, z = depth) {
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: (samples > 1 ? color : result).createView(),
          resolveTarget: samples > 1 ? result.createView() : undefined,
          loadOp: "clear",
          storeOp:
            samples > 1 && target.storeMultisampledColorBuffer === false
              ? "discard"
              : "store",
          clearValue: [0, 0, 0, 0],
        },
      ],
      depthStencilAttachment: {
        view: z.createView(),
        depthLoadOp: mode ? "load" : "clear",
        depthClearValue: clear,
        depthStoreOp: "store",
      },
    });

    for (const { commands, pipeline } of list) {
      for (const [op, args] of commands) {
        if (mode && op === "setPipeline")
          pass.setPipeline(probes.get(pipeline)[mode]);
        else pass[op](...args);
      }
    }

    pass.end();
  }

  // First reproduce the opaque depth with the actual cutouts and MSAA.
  const encoder = device.createCommandEncoder();
  replay(encoder, opaque);
  device.queue.submit([encoder.finish()]);

  async function count(list, mode) {
    const enc = device.createCommandEncoder();
    replay(enc, list, mode);
    enc.copyTextureToBuffer(
      { texture: result },
      { buffer: readback, bytesPerRow },
      size
    );
    device.queue.submit([enc.finish()]);
    await readback.mapAsync(GPUMapMode.READ);
    const values = new Float16Array(readback.getMappedRange());

    let attempts = 0,
      covered = 0,
      reads = 0,
      peak = 0;

    const columns = Math.ceil(width / 16);
    const tiles = new Uint8Array(columns * Math.ceil(height / 16));

    for (let y = 0; y < height; y++) {
      const end = (y * bytesPerRow) / 2 + width * 4;

      for (let i = end - width * 4; i < end; i += 4) {
        if (values[i + 1] > 0)
          tiles[(y >> 4) * columns + ((i - (y * bytesPerRow) / 2) >> 6)] = 1;
        attempts += values[i];
        covered += values[i + 1];
        reads += values[i + 2];
        peak = Math.max(peak, values[i]);
      }
    }

    readback.unmap();

    if (!Number.isFinite(reads) || peak >= 2048)
      throw Error("Counter overflow");

    return {
      attempts,
      covered,
      reads,
      peak,
      tiles: tiles.reduce((a, b) => a + b, 0),
    };
  }

  const rows = [];

  for (const family of families) {
    const list = selected.filter((d) => d.family === family);
    const all = await count(list, "all");
    const equal = await count(list, "equal");

    let triangles = 0,
      calls = 0;

    for (const { commands, g } of list) {
      for (const [op, params] of commands) {
        if (!op.startsWith("draw")) continue;

        const [n, instances] = op.endsWith("Indirect")
          ? g.indirect.array.subarray(params[1] / 4, params[1] / 4 + 2)
          : params;

        triangles += (n * instances) / 3;
        calls++;
      }
    }

    rows.push({
      family,
      calls,
      triangles,
      tiles: all.tiles,
      tilesAtDepth: equal.tiles,
      attempts: Math.round(all.attempts),
      cuts: Math.round(all.attempts - all.covered),
      covered: Math.round(all.covered),
      atDepth: Math.round(equal.covered),
      peak: all.peak,
      possibleReads: Math.round(all.reads),
      readsAtDepth: Math.round(equal.reads),
    });
  }

  if (visibilityCode && samples === 1) throw Error("Hi-Z needs MSAA");

  const visibility = visibilityCode
    ? await window.__visibility({
        device,
        depth,
        width,
        height,
        opaque,
        modules,
        replay,
        readback,
        result,
        bytesPerRow,
        code: visibilityCode,
        cards,
        rounds,
      })
    : undefined;

  const error = await device.popErrorScope();

  if (error) throw Error(error.message);

  for (const allocation of [depth, color, result, readback])
    allocation.destroy();

  return {
    width,
    height,
    samples,
    rows,
    passes: window.__raster.passes,
    visibility,
  };
}
