// Best-case visibility experiment. Use the final opaque depth for the same
// view, so there is no camera lag. Excludes CPU packing, uploads and the
// cost of obtaining depth. Never feeds a past frame into the live renderer.
export async function visibility({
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
  code,
  cards: mode,
  rounds,
}) {
  const ids = mode === "ids";
  const usage = GPUBufferUsage;
  const scratch = [];
  const { camera, treeLayout } = window.__cost;

  const boxes = [],
    words = [],
    runs = [],
    args = [];

  const destinations = [];
  const variants = new Map();
  const filtered = [];

  async function treePipeline(d) {
    const { desc, pipeline } = d;

    // The ID variant also binds this geometry's particular instance table.
    const cached = variants.get(pipeline);

    if (cached && (!ids || cached.geometry === d.g)) return cached;
    const vertex = desc.vertex;
    const src = modules.get(vertex.module);
    const buffers = vertex.buffers.slice();

    const treeSlot = buffers.findIndex(
      (b) => b.stepMode === "instance" && b.attributes[0].format === "unorm16x4"
    );

    const builtin = /@builtin\(\s*instance_index\s*\)/;

    if (
      !treeLayout ||
      treeSlot < 0 ||
      !builtin.test(src) ||
      d.g.attributes.treeOrder
    )
      throw Error("Expected the pooled tree quad and original ranks");
    // Keep original ranks for tile lookup, species and thinning in both modes.
    const layout = buffers[treeSlot];
    const input = layout.attributes[0].shaderLocation;
    const index = { format: "uint32", offset: ids ? 0 : 8, shaderLocation: 2 };
    buffers[treeSlot] = {
      ...layout,
      arrayStride: ids ? 4 : 12,
      attributes: ids ? [index] : [...layout.attributes, index],
    };

    let shader = src.replace(builtin, "@location(2)");
    let pipelineLayout = desc.layout;
    let group;

    if (ids) {
      // The live camera uses a vertex-only buffer. Give its unchanged bytes
      // storage usage for the replay. The ID stream stays a vertex attribute.
      const table = device.createBindGroupLayout({
        entries: [
          {
            binding: 0,
            visibility: GPUShaderStage.VERTEX,
            buffer: { type: "read-only-storage" },
          },
        ],
      });

      const source = buffer(d.g.attributes.tree.array);
      group = device.createBindGroup({
        layout: table,
        entries: [{ binding: 0, resource: { buffer: source } }],
      });
      const layouts = [0, 1, 2].map((i) => pipeline.getBindGroupLayout(i));
      pipelineLayout = device.createPipelineLayout({
        bindGroupLayouts: [...layouts, table],
      });
      const attribute = /@location\(\s*0\s*\)\s+tree\s*:\s*vec4<f32>,/;

      if (
        input !== 0 ||
        !attribute.test(shader) ||
        !shader.includes("-> VaryingsStruct {")
      )
        throw Error("Unexpected tree vertex shader");
      shader =
        "@group(3) @binding(0) var<storage,read> records: array<vec2u>;\n" +
        shader.replace(attribute, "").replace(
          "-> VaryingsStruct {",
          `-> VaryingsStruct {
          let record=records[instanceIndex];
          let tree=vec4f(unpack2x16unorm(record.x),unpack2x16unorm(record.y));`
        );
    }

    const module = device.createShaderModule({ code: shader });

    const changed = await device.createRenderPipelineAsync({
      ...desc,
      layout: pipelineLayout,
      vertex: { ...vertex, module, buffers },
    });

    const variant = { pipeline: changed, group, treeSlot, geometry: d.g };
    variants.set(pipeline, variant);

    return variant;
  }

  function tree(g, first, n) {
    const { slots, shift, size, encoding, vertical } = treeLayout;
    const { kindBits = 0, ground, heightStep, radiusStep } = encoding;
    const a = g.attributes.tree.array;

    // The bounds table stores the original slot in an f32.
    if (ids && first + n > 2 ** 24)
      throw Error("Tree ID exceeds exact float range");

    for (let i = first; i < first + n; i++) {
      const k = (i >> shift) * 4;
      const x = slots[k] + (size * a[4 * i]) / 65535;
      const z = slots[k + 1] + (size * a[4 * i + 1]) / 65535;

      const y =
        ((a[4 * i + 2] & (65535 >> kindBits)) / ground.scale - ground.offset) *
        vertical;

      const h = (a[4 * i + 3] >> 8) * heightStep;
      const r = (a[4 * i + 3] & 255) * radiusStep;
      // Include a margin around the canopy for the visibility estimate.
      const pad = Math.max(30, r * 5 + h * 0.5);
      boxes.push(
        x - pad,
        y - pad,
        z - pad,
        ids ? i : words.length,
        x + pad,
        y + 1.6 * h + pad,
        z + pad,
        ids ? 2 : 6
      );

      if (ids) continue;
      words.push(
        a[4 * i] | (a[4 * i + 1] << 16),
        a[4 * i + 2] | (a[4 * i + 3] << 16),
        i
      );
    }
  }

  function building(g, first, n, base) {
    const index = g.index.array;
    const wide = index.BYTES_PER_ELEMENT === 4;
    const p = g.attributes.position.array;
    const block = 64 * 3;

    for (let start = first; start < first + n; start += block) {
      const end = Math.min(start + block, first + n);

      let x = Infinity,
        y = Infinity,
        z = Infinity,
        X = -Infinity,
        Y = -Infinity,
        Z = -Infinity;

      const at = words.length;

      for (let j = start; j < end; j++) {
        if (wide) words.push(index[j]);
        else if ((j - start) % 2 === 0)
          words.push(index[j] | (j + 1 < end ? index[j + 1] << 16 : 0));
        const v = 3 * (base + index[j]);
        x = Math.min(x, p[v]);
        y = Math.min(y, p[v + 1]);
        z = Math.min(z, p[v + 2]);
        X = Math.max(X, p[v]);
        Y = Math.max(Y, p[v + 1]);
        Z = Math.max(Z, p[v + 2]);
      }

      boxes.push(
        x - 0.05,
        y - 0.05,
        z - 0.05,
        at,
        X + 0.05,
        Y + 0.05,
        Z + 0.05,
        (end - start) * (wide ? 2 : 1)
      );
    }
  }

  for (const d of opaque) {
    const { family, g } = d;

    if (family !== "cards" && (family !== "buildings" || mode !== "all")) {
      filtered.push(d);
      continue;
    }

    const cards = family === "cards";
    const wide = g.index.array.BYTES_PER_ELEMENT === 4;

    const { pipeline, group, treeSlot } = cards
      ? await treePipeline(d)
      : { pipeline: d.pipeline };

    const commands = [];

    for (const [op, params] of d.commands) {
      if (op === "setPipeline") {
        commands.push([op, [pipeline]]);

        if (group) commands.push(["setBindGroup", [3, group]]);
        continue;
      }

      if (cards && op === "setVertexBuffer" && params[0] === treeSlot) {
        commands.push([op, [treeSlot, null]]);
        continue;
      }

      if (!cards && op === "setIndexBuffer") {
        commands.push([op, [null, wide ? "uint32" : "uint16"]]);
        continue;
      }

      if (op !== "drawIndexedIndirect") {
        commands.push([op, params]);
        continue;
      }

      const i = params[1] / 4;

      const [n, count, first, base, instance] = g.indirect.array.subarray(
        i,
        i + 5
      );

      if (!count || !n) continue;
      const start = boxes.length / 8;

      if (cards && !ids) while (words.length % 3) words.push(0);
      const offset = ids ? start : words.length;

      if (cards) tree(g, instance, count);
      else building(g, first, n, base);
      commands.push([op, [null, args.length * 4]]);
      args.push(
        n,
        count,
        cards ? first : offset * (wide ? 1 : 2),
        base,
        ids ? offset : cards ? offset / 3 : instance
      );
      runs.push(start, boxes.length / 8, offset, cards ? 1 : wide ? 2 : 0);
      destinations.push(family);
    }

    filtered.push({ ...d, pipeline, commands });
  }

  if (words.length >= 2 ** 24 || !runs.length)
    throw Error("Unsupported visibility input size");

  function buffer(data, flags = 0) {
    const b = device.createBuffer({
      size: data.byteLength,
      usage: usage.STORAGE | usage.COPY_DST | flags,
    });

    device.queue.writeBuffer(b, 0, data);
    scratch.push(b);

    return b;
  }

  const uniform = new Float32Array(20);
  uniform.set(
    camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).elements
  );
  new Uint32Array(uniform.buffer).set(
    [width, height, Number(camera.reversedDepth), boxes.length / 8],
    16
  );
  const draw = buffer(new Uint32Array(args), usage.INDIRECT | usage.COPY_SRC);

  const packed = buffer(
    new Uint32Array(ids ? boxes.length / 8 : words.length),
    usage.INDEX | usage.VERTEX
  );

  const tiles = (step) =>
    buffer(
      new Float32Array(Math.ceil(width / step) * Math.ceil(height / step))
    );

  const resources = [
    buffer(uniform, usage.UNIFORM),
    depth.createView(),
    tiles(8),
    tiles(32),
    buffer(new Float32Array(boxes)),
    buffer(new Uint32Array(boxes.length / 8)),
    buffer(new Uint32Array(runs)),
    draw,
    ids ? null : buffer(new Uint32Array(words)),
    packed,
  ];

  for (const d of filtered) {
    for (const [op, params] of d.commands) {
      if (op === "drawIndexedIndirect" && params[0] === null) params[0] = draw;

      if (op === "setIndexBuffer" && params[0] === null) params[0] = packed;

      if (op === "setVertexBuffer" && params[1] === null) params[1] = packed;
    }
  }

  const module = device.createShaderModule({ code });
  const info = await module.getCompilationInfo();

  for (const msg of info.messages)
    if (msg.type === "error") throw Error(msg.message + " at " + msg.lineNum);

  async function stage(entryPoint, bindings, x, y = 1) {
    const pipeline = await device.createComputePipelineAsync({
      layout: "auto",
      compute: { module, entryPoint },
    });

    const group = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: bindings.map((binding) => ({
        binding,
        resource:
          binding === 1 ? resources[binding] : { buffer: resources[binding] },
      })),
    });

    return (pass) => {
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group);
      pass.dispatchWorkgroups(Math.ceil(x), Math.ceil(y));
    };
  }

  const groups = boxes.length / 8 / 64;
  const scan = await stage("scan", [4, 5, 6, 7, 9], destinations.length);
  const pack = [scan];

  if (!ids) pack.push(await stage("scatter", [0, 4, 5, 8, 9], groups));
  const bounds = await stage("testBounds", [0, 2, 3, 4, 5], groups);

  const steps = [
    await stage("reduceDepth", [0, 1, 2], width / 8, height / 8),
    await stage("reduceTiles", [0, 2, 3], width / 256, height / 256),
    bounds,
    ...pack,
  ];

  const frustum =
    mode === "all"
      ? null
      : [await stage("testFrustum", [0, 2, 3, 4, 5], groups), ...pack];

  function compact(encoder, stages = steps) {
    const pass = encoder.beginComputePass();

    for (const step of stages) step(pass);
    pass.end();
  }

  function prepare(stages = steps) {
    const encoder = device.createCommandEncoder();
    compact(encoder, stages);
    device.queue.submit([encoder.finish()]);
  }

  const stats = device.createBuffer({
    size: draw.size,
    usage: usage.MAP_READ | usage.COPY_DST,
  });

  const encoder = device.createCommandEncoder();
  compact(encoder);
  encoder.copyBufferToBuffer(draw, 0, stats, 0, stats.size);
  device.queue.submit([encoder.finish()]);
  await stats.mapAsync(GPUMapMode.READ);
  const updated = new Uint32Array(stats.getMappedRange());
  const counts = {};
  destinations.forEach((name, i) => {
    const at = 5 * i + (name === "cards" ? 1 : 0);
    const row = (counts[name] ??= { before: 0, after: 0 });
    row.before += args[at];
    row.after += updated[at];
  });
  stats.unmap();
  stats.destroy();

  const candidate = device.createTexture({
    size: [width, height],
    format: depth.format,
    sampleCount: depth.sampleCount,
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT,
  });

  const proof = await device.createComputePipelineAsync({
    layout: "auto",
    compute: {
      module: device.createShaderModule({
        code: `
    @group(0) @binding(0) var a: texture_depth_multisampled_2d;
    @group(0) @binding(1) var b: texture_depth_multisampled_2d;
    @group(0) @binding(2) var<storage,read_write> n: atomic<u32>;
    @compute @workgroup_size(8,8)
    fn check(@builtin(global_invocation_id) id: vec3u) {
      if(any(id.xy>=textureDimensions(a))){return;}
      for(var i=0u;i<textureNumSamples(a);i++){
        if(textureLoad(a,id.xy,i)!=textureLoad(b,id.xy,i)){
          atomicAdd(&n,1u);
        }
      }
    }
  `,
      }),
      entryPoint: "check",
    },
  });

  const total = buffer(new Uint32Array(1), usage.COPY_SRC);

  const check = device.createBindGroup({
    layout: proof.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: candidate.createView() },
      { binding: 1, resource: depth.createView() },
      { binding: 2, resource: { buffer: total } },
    ],
  });

  const map = device.createBuffer({
    size: 4,
    usage: usage.MAP_READ | usage.COPY_DST,
  });

  async function image(list, base = false) {
    const e = device.createCommandEncoder();
    replay(e, list, undefined, base ? depth : candidate);

    if (!base) {
      e.clearBuffer(total);
      const pass = e.beginComputePass();
      pass.setPipeline(proof);
      pass.setBindGroup(0, check);
      pass.dispatchWorkgroups(Math.ceil(width / 8), Math.ceil(height / 8));
      pass.end();
      e.copyBufferToBuffer(total, 0, map, 0, 4);
    }

    e.copyTextureToBuffer(
      { texture: result },
      { buffer: readback, bytesPerRow },
      [width, height]
    );
    device.queue.submit([e.finish()]);
    await readback.mapAsync(GPUMapMode.READ);
    const copy = new Uint16Array(readback.getMappedRange().slice(0));
    readback.unmap();

    return copy;
  }

  const reference = await image(opaque, true);

  const compare = async (list) => {
    const changed = await image(list);

    const left = new Float16Array(reference.buffer),
      right = new Float16Array(changed.buffer);

    let differences = 0,
      large = 0,
      max = 0;

    for (let i = 0; i < reference.length; i++) {
      if (reference[i] === changed[i]) continue;
      differences++;
      const delta = Math.abs(left[i] - right[i]);

      if (delta > 0.001) large++;
      max = Math.max(max, delta);
    }

    await map.mapAsync(GPUMapMode.READ);
    const depthSamples = new Uint32Array(map.getMappedRange())[0];
    map.unmap();

    return { differences, large, max, depthSamples };
  };

  const comparison = {};
  device.queue.writeBuffer(
    resources[5],
    0,
    new Uint32Array(boxes.length / 8).fill(1)
  );
  prepare(pack);
  comparison.noCulling = await compare(filtered);

  if (frustum) {
    prepare(frustum);
    comparison.frustum = await compare(filtered);
  }

  prepare();

  for (const family of frustum
    ? ["control", "cards"]
    : ["control", "buildings", "cards", "both"]) {
    comparison[family] = await compare(
      opaque.map((d, i) =>
        family === "both" || d.family === family ? filtered[i] : d
      )
    );
  }

  map.destroy();
  // The scan overwrites the flags with offsets. Reset them on each repeat.
  const stepTimes = {};

  for (let i = 0; i < steps.length; i++) {
    const e = device.createCommandEncoder();
    const pass = e.beginComputePass();

    for (let j = 0; j < 8; j++) {
      if (steps[i] === scan) bounds(pass);
      steps[i](pass);
    }

    pass.end();
    const cmd = e.finish();
    await device.queue.onSubmittedWorkDone();
    const start = performance.now();
    device.queue.submit([cmd]);
    await device.queue.onSubmittedWorkDone();
    stepTimes[
      ["depth", "tiles", "visibility", "visibilityAndScan", "scatter"][i]
    ] = (performance.now() - start) / 8;
  }

  const timings = { original: [], precompacted: [], together: [] };

  if (frustum) timings.frustum = [];
  const cases = Object.keys(timings);

  for (let i = -1; i < rounds; i++) {
    for (const name of cases) {
      const e = device.createCommandEncoder();

      // Frustum-only uses a different draw list. Restore the Hi-Z list before measuring the prepared case.
      if (frustum && name === "precompacted") prepare();

      for (let j = 0; j < 5; j++) {
        if (name === "frustum") compact(e, frustum);

        if (name === "together") compact(e);
        replay(
          e,
          name === "original" ? opaque : filtered,
          undefined,
          candidate
        );
      }

      const commands = e.finish();
      await device.queue.onSubmittedWorkDone();
      const start = performance.now();
      device.queue.submit([commands]);
      await device.queue.onSubmittedWorkDone();

      if (i >= 0) timings[name].push((performance.now() - start) / 5);
    }

    cases.push(cases.shift());
  }

  candidate.destroy();

  for (const b of scratch) b.destroy();

  return { mode, counts, comparison, stepTimes, timings };
}
