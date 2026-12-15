import {
  type Box3,
  type BufferAttribute,
  IndirectStorageBufferAttribute,
  StorageBufferAttribute,
  type StorageInstancedBufferAttribute,
  type WebGPURenderer,
} from "three/webgpu";
import type { TreeEncoding } from "../trees/manifest";
import { VERTICAL_SCALE } from "../terrain/scale";
import { LEVELS, SIDE } from "./pages";
import { changedCards } from "./trees";

declare const GPUBufferUsage: Record<
  "STORAGE" | "UNIFORM" | "COPY_DST",
  number
>;

const GROUP = 128;

// One invocation per resident tree in the light frustum. Test the bounds
// of its crown against page tags before issuing any vertex or raster work.
// A crown straddling several pages still needs just one indirect instance.
function source(encoding: TreeEncoding, size: number) {
  const { ground, heightStep, radiusStep, kindBits } = encoding;

  return /* wgsl */ `
struct Frame {
  basis:mat4x4f,
  grid:vec4f,
}
struct Args {
  count:u32,
  instances:atomic<u32>,
  first:u32,
  base:u32,
  start:u32,
}
@group(0) @binding(0) var<uniform> frame:Frame;
@group(0) @binding(1) var<storage,read> batches:array<vec4u>;
@group(0) @binding(2) var<storage,read> trees:array<vec2u>;
@group(0) @binding(3) var<storage,read> tags:array<vec4f>;
@group(0) @binding(4) var<storage,read_write> ids:array<u32>;
@group(0) @binding(5) var<storage,read_write> args:Args;

@compute @workgroup_size(${GROUP})
fn cards(@builtin(workgroup_id) g:vec3u,@builtin(local_invocation_index) lane:u32) {
  let batch=batches[g.x];
  let i=batch.x+lane;
  if(i>=batch.y){return;}
  let record=trees[i];
  let xz=bitcast<vec2f>(batch.zw)+unpack2x16unorm(record.x)*${size.toFixed(6)};
  let y=(f32(record.y & ${65535 >> (kindBits ?? 0)}u)/${ground.scale.toFixed(6)}-${ground.offset.toFixed(6)})*${VERTICAL_SCALE};
  let height=f32(record.y>>24u)*${heightStep.toFixed(6)};
  let radius=f32((record.y>>16u)&255u)*${radiusStep.toFixed(6)};
  let p=(frame.basis*vec4f(xz.x,y+height*0.5,xz.y,1)).xy;
  // Include the tallest half-card, girth, and wind displacement.
  let span=height*0.65+radius*1.8+1.0;
  let width=frame.grid.z;
  let origin=vec2i(round(frame.grid.xy/width));
  let lo=max(origin,vec2i(floor((p-span)/width)));
  let hi=min(origin+vec2i(${SIDE - 1}),vec2i(floor((p+span)/width)));
  for(var cy=lo.y;cy<=hi.y;cy++){
    for(var cx=lo.x;cx<=hi.x;cx++){
      let wrapped=vec2u(vec2i(cx,cy))&vec2u(${SIDE - 1}u);
      let tag=tags[${LEVELS * SIDE * SIDE}u+wrapped.y*${SIDE}u+wrapped.x];
      if(tag.w==2.0 && all(vec2i(tag.xy)==vec2i(cx,cy))){
        ids[atomicAdd(&args.instances,1u)]=i;
        return;
      }
    }
  }
}
`;
}

interface Backend {
  device: GPUDevice;
  get(attribute: BufferAttribute): { buffer?: GPUBuffer };
  createStorageAttribute(attribute: BufferAttribute): void;
  createIndirectStorageAttribute(attribute: BufferAttribute): void;
}

interface Registration {
  current?: WorldCards;
}

export const forest: Registration = {};

export class WorldCards {
  private tiles = new Map<
    number,
    { key: string; count: number; bounds: Box3; x: number; z: number }
  >();
  private gpu?: ReturnType<WorldCards["create"]>;
  private input!: StorageInstancedBufferAttribute;
  ids!: StorageBufferAttribute;
  readonly args = new IndirectStorageBufferAttribute(
    new Uint32Array([6, 0, 0, 0, 0]),
    1
  );
  candidates = 0;
  private version = 0;

  constructor(
    private encoding: TreeEncoding,
    private size: number
  ) {}

  mount() {
    forest.current = this;

    return () => {
      if (forest.current === this) forest.current = undefined;
      this.invalidate();
    };
  }

  invalidate() {
    for (const tile of this.tiles.values())
      changedCards.set(tile.key, tile.bounds);
  }

  resize(input: StorageInstancedBufferAttribute) {
    this.gpu?.dispose();
    this.gpu = undefined;
    this.ids?.dispose();
    this.input = input;
    this.ids = new StorageBufferAttribute(new Uint32Array(input.count), 1);
  }

  add(
    first: number,
    count: number,
    key: string,
    x: number,
    z: number,
    bounds: Box3
  ) {
    this.version++;
    this.tiles.set(first, { count, key, x, z, bounds });
    changedCards.set(key, bounds);
  }

  remove(first: number) {
    const tile = this.tiles.get(first);

    if (tile) changedCards.set(tile.key, tile.bounds);
    this.version++;
    this.tiles.delete(first);
  }

  private create(renderer: WebGPURenderer) {
    // SAFETY: the WebGPU renderer owns the pooled instance buffer and
    // registers the indirect and storage attributes on their first draw.
    const backend = renderer.backend as typeof renderer.backend & Backend;
    const { device } = backend;

    const shader = device.createShaderModule({
      label: "VSM tree selection",
      code: source(this.encoding, this.size),
    });

    const pipeline = device.createComputePipeline({
      layout: "auto",
      compute: { module: shader, entryPoint: "cards" },
    });

    const frame = device.createBuffer({
      size: 80,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    // Slots are a multiple of GROUP and each tile owns whole slots.
    const runs = new Uint32Array(Math.ceil(this.input.count / GROUP) * 4);
    const floats = new Float32Array(runs.buffer);

    const batches = device.createBuffer({
      size: runs.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });

    let group: GPUBindGroup | undefined;
    let previous: GPUBuffer[] = [];
    let version = -1;
    let n = 0;
    const previousFrame = new Float32Array(19);

    return {
      dispatch: (tags: GPUBuffer, transform: Float32Array<ArrayBuffer>) => {
        if (!backend.get(this.input).buffer)
          backend.createStorageAttribute(this.input);

        if (!backend.get(this.ids).buffer)
          backend.createStorageAttribute(this.ids);

        if (!backend.get(this.args).buffer)
          backend.createIndirectStorageAttribute(this.args);
        const args = backend.get(this.args).buffer!;

        const buffers = [
          frame,
          batches,
          backend.get(this.input).buffer!,
          tags,
          backend.get(this.ids).buffer!,
          args,
        ];

        if (!group || buffers.some((buffer, i) => buffer !== previous[i])) {
          group = device.createBindGroup({
            layout: pipeline.getBindGroupLayout(0),
            entries: buffers.map((buffer, binding) => ({
              binding,
              resource: { buffer },
            })),
          });
          previous = buffers;
        }

        const grid = transform.subarray(40, 43);
        const [x, y, width] = grid;
        const basis = transform.subarray(16, 32);

        if (
          version !== this.version ||
          basis.some((v, i) => v !== previousFrame[i]) ||
          grid.some((v, i) => v !== previousFrame[16 + i])
        ) {
          version = this.version;
          previousFrame.set(basis);
          previousFrame.set(grid, 16);
          n = 0;
          this.candidates = 0;

          for (const [first, tile] of this.tiles) {
            // Cull whole streamed tiles in light space before the finer GPU test.
            const { min, max } = tile.bounds;

            const outside = (axis: number, start: number) => {
              const a = basis[axis],
                b = basis[axis + 4],
                c = basis[axis + 8];

              const middle =
                ((min.x + max.x) * a +
                  (min.y + max.y) * b +
                  (min.z + max.z) * c) *
                0.5;

              const r =
                ((max.x - min.x) * Math.abs(a) +
                  (max.y - min.y) * Math.abs(b) +
                  (max.z - min.z) * Math.abs(c)) *
                0.5;

              return middle + r < start || middle - r > start + width * SIDE;
            };

            if (outside(0, x) || outside(1, y)) continue;
            this.candidates += tile.count;

            for (let i = first; i < first + tile.count; i += GROUP) {
              runs[n++] = i;
              runs[n++] = first + tile.count;
              floats[n++] = tile.x;
              floats[n++] = tile.z;
            }
          }

          device.queue.writeBuffer(frame, 0, basis);
          device.queue.writeBuffer(frame, 64, transform.subarray(40, 44));

          if (n) device.queue.writeBuffer(batches, 0, runs.subarray(0, n));
        }

        const encoder = device.createCommandEncoder();
        encoder.clearBuffer(args, 4, 4);

        if (n) {
          const pass = encoder.beginComputePass({
            label: "VSM tree selection",
          });

          pass.setPipeline(pipeline);
          pass.setBindGroup(0, group);
          pass.dispatchWorkgroups(n / 4);
          pass.end();
        }

        device.queue.submit([encoder.finish()]);
      },
      dispose() {
        frame.destroy();
        batches.destroy();
      },
    };
  }

  select(
    renderer: WebGPURenderer,
    tags: GPUBuffer,
    transform: Float32Array<ArrayBuffer>
  ) {
    this.gpu ??= this.create(renderer);
    this.gpu.dispatch(tags, transform);
  }

  dispose() {
    this.gpu?.dispose();
    this.gpu = undefined;
    this.ids.dispose();
    this.args.dispose();
  }
}
