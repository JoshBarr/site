import {
  BLOCK,
  CAPACITY,
  COUNT,
  FULL,
  SPLIT,
  WORLD,
  LEVELS,
  SIDE,
  MAX_PAIRS,
  MAX_TILES,
  PAGE,
} from "./pages";
import { shaders } from "./shaders";

// The project's DOM declarations expose the interfaces without the constants.
declare const GPUBufferUsage: Record<
  "STORAGE" | "COPY_SRC" | "COPY_DST" | "INDIRECT" | "UNIFORM" | "MAP_READ",
  number
>;

declare const GPUTextureUsage: { RENDER_ATTACHMENT: number };
declare const GPUMapMode: { READ: number };
declare const GPUShaderStage: { COMPUTE: number };

interface Update {
  source: GPUTexture;
  pool: GPUBuffer;
  table: GPUBuffer;
  transform: Float32Array<ArrayBuffer>;
  records: Uint32Array<ArrayBuffer>;
  invalid: Float32Array<ArrayBuffer>;
  reset: boolean;
  added: number;
  maxClusters: number;
}

export function createGpu(device: GPUDevice) {
  const usage = GPUBufferUsage;
  const storage = usage.STORAGE | usage.COPY_DST | usage.COPY_SRC;
  const resources = new Set<GPUBuffer>();
  const retired: GPUBuffer[] = [];

  function buffer(size: number, label: string, flags = storage) {
    const result = device.createBuffer({
      label: "VSM " + label,
      size,
      usage: flags,
    });

    resources.add(result);

    return result;
  }

  const view = buffer(176, "view", usage.UNIFORM | usage.COPY_DST);

  const snapshot = SPLIT
    ? buffer(SIDE * SIDE * PAGE * PAGE * 4, "static depth")
    : null;

  const keys = buffer(COUNT * 4, "keys");
  const cache = buffer(CAPACITY * 48, "cache");
  const counts = buffer(44, "counts");
  const invalid = buffer(MAX_TILES * 2 * 16, "invalid");
  const dispatch = buffer(24, "dispatch", storage | usage.INDIRECT);
  const tiles = buffer(MAX_TILES * 32, "tiles");
  const pairs = buffer(MAX_PAIRS * 8, "pairs");
  const args = buffer(16, "draw", storage | usage.INDIRECT);
  let geometry: GPUBuffer;
  let boxes: GPUBuffer;

  const module = device.createShaderModule({
    label: "Virtual building shadows",
    code: shaders,
  });

  // R32F is unfilterable on some adapters.
  const layout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: {} },
      {
        binding: 1,
        visibility: GPUShaderStage.COMPUTE,
        texture: { sampleType: "unfilterable-float" },
      },
      {
        binding: 2,
        visibility: GPUShaderStage.COMPUTE,
        buffer: { type: "storage" },
      },
    ],
  });

  function kernel(entryPoint: string, ...bindings: number[]) {
    const pipeline = device.createComputePipeline({
      label: "VSM " + entryPoint,
      layout:
        entryPoint === "mark"
          ? device.createPipelineLayout({ bindGroupLayouts: [layout] })
          : "auto",
      compute: { module, entryPoint },
    });

    return (pass: GPUComputePassEncoder) => {
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, bind(pipeline, bindings));
    };
  }

  const save = SPLIT
    ? kernel("saveStatic", 3, 8, 16, ...(WORLD ? [0] : []))
    : null;

  const restore = SPLIT
    ? kernel("restoreStatic", 3, 8, 16, ...(WORLD ? [0] : []))
    : null;

  function transfer(set: ReturnType<typeof kernel>, label: string) {
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass({ label });
    set(pass);
    pass.dispatchWorkgroups(SIDE * SIDE);
    pass.end();
    device.queue.submit([encoder.finish()]);
  }

  const mark = kernel("mark", 0, 1, 2);
  const project = kernel("project", 0, 9, 10, 11);
  const classify = kernel("classify", 0, 2, 3, 4, 5, 6, 8);
  const allocate = kernel("allocate", 0, 2, 3, 4, 5);
  const prepare = kernel("prepare", 5, 7, 0);
  const clear = kernel("clearPages", 4, 8);
  const cull = kernel("cull", 4, 5, 9, 11, 12, 13);
  const finish = kernel("finish", 5, 13);

  const draw = device.createRenderPipeline({
    label: "VSM indirect",
    layout: "auto",
    vertex: { module, entryPoint: "building" },
    fragment: {
      module,
      entryPoint: "store",
      targets: [{ format: "r8unorm", writeMask: 0 }],
    },
  });

  const dummy = device.createTexture({
    size: [PAGE, PAGE],
    format: "r8unorm",
    usage: GPUTextureUsage.RENDER_ATTACHMENT,
  });

  const attachment = dummy.createView();

  // Bindings survive camera motion. Refresh them if the depth target
  // resizes or the geometry arena grows.
  const groups = new Map<
    GPUComputePipeline | GPURenderPipeline,
    GPUBindGroup
  >();

  let depth: GPUTexture;
  let localPool: GPUBuffer;
  let localTable: GPUBuffer;
  let bindings: GPUBindingResource[] = [];

  function bind(
    pipeline: GPUComputePipeline | GPURenderPipeline,
    ids: number[]
  ) {
    let group = groups.get(pipeline);

    if (!group) {
      group = device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: ids.map((binding) => ({
          binding,
          resource: bindings[binding],
        })),
      });
      groups.set(pipeline, group);
    }

    return group;
  }

  return {
    // Copy admitted ranges on-device. Grow both arenas together so a
    // streamed tile keeps its offsets and projected bounds.
    reserve(encoder: GPUCommandEncoder, blocks: number) {
      const size = blocks * BLOCK * 4;

      if (!geometry || size > geometry.size) {
        const previous = geometry;
        const oldBoxes = boxes;
        geometry = buffer(size, "geometry");
        boxes = buffer(blocks * 16, "cluster bounds");
        groups.clear();

        if (previous) {
          encoder.copyBufferToBuffer(previous, 0, geometry, 0, previous.size);
          encoder.copyBufferToBuffer(oldBoxes, 0, boxes, 0, oldBoxes.size);
          resources.delete(previous);
          resources.delete(oldBoxes);
          // Pending copies keep their sources alive until submission.
          retired.push(previous, oldBoxes);
        }
      }

      return geometry;
    },
    saveStatic() {
      if (save) transfer(save, "VSM save static");
    },
    restoreStatic(transform?: Float32Array<ArrayBuffer>) {
      if (restore && bindings.length) {
        if (WORLD && transform)
          device.queue.writeBuffer(view, 128, transform.subarray(32, 36));
        transfer(restore, "VSM restore static");
      }
    },
    update(encoder: GPUCommandEncoder, frame: Update) {
      const {
        source,
        pool,
        table,
        transform,
        records,
        reset,
        added,
        maxClusters,
      } = frame;

      if (depth !== source || !groups.size) {
        groups.clear();
        depth = source;
        localPool = pool;
        localTable = table;
        bindings = [
          { buffer: view },
          source.createView(),
          ...[
            keys,
            table,
            cache,
            counts,
            invalid,
            dispatch,
            pool,
            tiles,
            geometry,
            boxes,
            pairs,
            args,
            pairs,
            cache,
            ...(snapshot ? [snapshot] : []),
          ].map((buffer) => ({ buffer })),
        ];
      }

      device.queue.writeBuffer(view, 0, transform);

      if (records.length) device.queue.writeBuffer(tiles, 0, records);

      if (frame.invalid.length)
        device.queue.writeBuffer(invalid, 0, frame.invalid);

      if (reset) {
        encoder.clearBuffer(cache);
        encoder.clearBuffer(table);
      }

      encoder.clearBuffer(keys);
      encoder.clearBuffer(counts, 0, 28);
      encoder.clearBuffer(args);

      const compute = encoder.beginComputePass({ label: "VSM scheduling" });

      if (added) {
        project(compute);
        compute.dispatchWorkgroups(Math.ceil(maxClusters / 64), added);
      }

      mark(compute);
      compute.dispatchWorkgroups(
        Math.ceil(source.width / 32),
        Math.ceil(source.height / 32)
      );
      classify(compute);
      compute.dispatchWorkgroups(Math.ceil(CAPACITY / 64));
      allocate(compute);
      compute.dispatchWorkgroups(COUNT / 64);
      prepare(compute);
      compute.dispatchWorkgroups(1);
      clear(compute);
      compute.dispatchWorkgroupsIndirect(dispatch, 0);
      cull(compute);
      compute.dispatchWorkgroupsIndirect(dispatch, 12);
      finish(compute);
      compute.dispatchWorkgroups(1);
      compute.end();

      const pass = encoder.beginRenderPass({
        label: "VSM dirty pages",
        colorAttachments: [
          { view: attachment, loadOp: "clear", storeOp: "discard" },
        ],
      });

      pass.setPipeline(draw);
      pass.setBindGroup(0, bind(draw, [0, 8, 9, 10, 14, 15]));
      pass.drawIndirect(args, 0);
      pass.end();
      device.queue.submit([encoder.finish()]);

      for (const old of retired) old.destroy();
      retired.length = 0;
    },

    // Optional explicit inspection from ?cost. No readback in the frame loop.
    async inspect(cards?: GPUBuffer) {
      const flags = FULL && localPool ? CAPACITY * 4 : 0;

      const end = 48 + flags + (flags ? SIDE * SIDE * 16 : 0);

      const read = device.createBuffer({
        size: end + (cards ? 4 : 0),
        usage: usage.COPY_DST | usage.MAP_READ,
      });

      try {
        const encoder = device.createCommandEncoder();
        encoder.copyBufferToBuffer(counts, 0, read, 0, 44);
        encoder.copyBufferToBuffer(args, 4, read, 44, 4);

        if (cards) encoder.copyBufferToBuffer(cards, 4, read, end, 4);

        if (flags) {
          encoder.copyBufferToBuffer(
            localPool,
            CAPACITY * PAGE * PAGE * 4,
            read,
            48,
            flags
          );
          encoder.copyBufferToBuffer(
            localTable,
            LEVELS * SIDE * SIDE * 16,
            read,
            48 + flags,
            SIDE * SIDE * 16
          );
        }

        device.queue.submit([encoder.finish()]);
        await read.mapAsync(GPUMapMode.READ);

        const bytes = read.getMappedRange();
        let localPages = 0;
        let casterPages = 0;

        if (flags) {
          const touched = new Uint32Array(bytes, 48, CAPACITY);
          const rows = new Float32Array(bytes, 48 + flags, SIDE * SIDE * 4);

          for (let i = 0; i < rows.length; i += 4) {
            if (rows[i + 3] === 0) continue;
            localPages++;
            casterPages += touched[rows[i + 2]];
          }
        }

        const [
          free,
          old,
          recent,
          misses,
          hits,
          dirty,
          overflow,
          pagesDrawn,
          totalMissing,
          peakPairs,
          overflows,
          instances,
        ] = new Uint32Array(bytes, 0, 12);

        return {
          treeInstances: cards ? new Uint32Array(bytes, end, 1)[0] : undefined,
          requested: hits + misses,
          localPages,
          casterPages,
          hits,
          dirty,
          missing: misses - dirty,
          instances,
          overflow,
          free,
          old,
          recent,
          pagesDrawn,
          totalMissing,
          peakPairs,
          overflows,
        };
      } finally {
        read.destroy();
      }
    },
    dispose() {
      dummy.destroy();

      for (const b of resources) b.destroy();

      for (const b of retired) b.destroy();
      groups.clear();
    },
  };
}
