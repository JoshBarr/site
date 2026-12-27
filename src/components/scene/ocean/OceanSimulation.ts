import {
  ComputeNode,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  StorageTexture,
  Vector3,
  WebGPURenderer,
} from "three/webgpu";
import {
  Fn,
  If,
  clamp,
  cos,
  float,
  instanceIndex,
  instancedArray,
  int,
  ivec2,
  localId,
  max,
  select,
  sin,
  textureStore,
  uint,
  uniform,
  vec2,
  vec4,
  workgroupArray,
  workgroupBarrier,
  workgroupId,
} from "three/tsl";
import { computeWithFrame } from "../frame/compute";
import { track } from "../loading";
import { switchedOff } from "../stats";
import { buildSpectrum, Cascade, OceanConditions } from "./spectrum";

// TSL complex numbers are vec2 (re, im). Typed loosely: the TSL typings
// don't follow swizzles and arithmetic through generic nodes.
type Complex = any;

const cmul = (a: Complex, b: Complex): Complex =>
  vec2(a.x.mul(b.x).sub(a.y.mul(b.y)), a.x.mul(b.y).add(a.y.mul(b.x)));

/** Multiply by i. */
const ci = (a: Complex): Complex => vec2(a.y.negate(), a.x);

/**
 * Where the choppiness folds the surface over, its points close up to
 * nothing and the slope between them runs off to infinity: they're held
 * this far apart (of their spacing at rest), and the slope to this.
 */
const LEAST_STRETCH = 0.1;
const STEEPEST = 6;

/**
 * The derivatives' mips written here, a dispatch a level for all the
 * cascades. Left to three they're drawn, a render pass for each level of
 * each texture: 21 passes a frame for three cascades of 128, which is 0.1 ms
 * of an M1's frame at the noon overview (12.39 against 12.50, four rounds;
 * ?off=seamips for three's). The dispatches cost nothing that shows: made
 * for the first frames only, the frame's the same. Skipping the passes
 * gives back 0.25 or more, but most of that is the sea shaded from empty
 * mips, not the passes.
 */
const OWN_MIPS = !switchedOff("seamips");

/**
 * FFT ocean (Tessendorf). Each frame:
 *   1. advance the spectrum to the current time, producing eight real fields
 *      packed two-per-complex into two vec4 buffers,
 *   2. inverse FFT rows then columns (Stockham, radix 2, no bit reversal),
 *   3. write displacement and derivative textures per cascade.
 *
 * displacement: (x, y, z, -), read by the vertices at full size, so without
 * mips. derivatives: (slope x, slope z, jacobian, slope squared), all the
 * pixels need, with mips: the squares' mean less the mean's square is the
 * slope the mips have averaged away.
 *
 *   4. the derivatives' mips, each level the mean of the four texels over
 *      it, in the same compute pass (see OWN_MIPS).
 */
export class OceanSimulation {
  readonly size: number;
  readonly cascades: Cascade[];
  readonly displacement: StorageTexture[];
  readonly derivatives: StorageTexture[];
  readonly time = uniform(0);
  /** Horizontal displacement scale; higher is sharper crests. */
  readonly choppiness = uniform(1);
  /** Maximum excursion if every mode in every cascade peaks together. */
  excursion = 0;
  /** How high it stands, three deviations: a wave in several hundred's over. */
  swell = 0;
  /**
   * The spread of each cascade's jacobian about 1, as the spectrum has it
   * (./spectrum.ts `folding`).
   */
  readonly folding = uniform(new Vector3());

  private h0: any;
  private waves: any;
  private passes: ComputeNode[] = [];
  /**
   * Its pipelines compiling, then compiled: three dispatches a compute
   * pass whether its pipeline's ready or not, and compiled synchronously
   * they'd hold up the GPU process (see ../pipelines.ts).
   */
  private compiled: Promise<void> | null = null;
  private ready = false;

  constructor(size: number, cascades: Cascade[]) {
    this.size = size;
    this.cascades = cascades;

    // Mips only for those read through them: they're made again every
    // frame.
    const texture = (mips: boolean) => {
      const t = new StorageTexture(size, size);
      t.type = HalfFloatType;
      t.wrapS = t.wrapT = RepeatWrapping;
      t.magFilter = LinearFilter;
      t.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter;
      // Has three give it every level, and draw them too unless told it
      // needn't.
      t.generateMipmaps = mips;
      t.mipmapsAutoUpdate = !OWN_MIPS;

      return t;
    };

    this.displacement = cascades.map(() => texture(false));
    this.derivatives = cascades.map(() => texture(true));

    this.build();
  }

  /** Builds the sea for `conditions`; gives back what it's made of. */
  setConditions(conditions: OceanConditions) {
    const spectrum = buildSpectrum(this.size, this.cascades, conditions);

    // Each complex coefficient contributes twice, once as its conjugate.
    // |real| + |imaginary| bounds the amplitude in any phase. Horizontal
    // displacement uses the same amplitudes along unit wave directions.
    const { h0 } = spectrum;
    let sum = 0;
    let squares = 0;

    for (let i = 0; i < h0.length; i += 4) {
      sum += Math.abs(h0[i]) + Math.abs(h0[i + 1]);
      squares += h0[i] ** 2 + h0[i + 1] ** 2;
    }

    this.excursion = 2 * sum;
    this.swell = 3 * Math.sqrt(2 * squares);

    this.folding.value.fromArray(spectrum.folding);

    for (const [node, data] of [
      [this.h0, spectrum.h0],
      [this.waves, spectrum.waves],
    ] as const) {
      node.value.array.set(data);
      node.value.needsUpdate = true;
    }

    return spectrum;
  }

  /**
   * The sea at `time`, s. Not `run`, its pipelines are still made ready,
   * but it's left as it last was: it's a function of the time alone, so
   * the next run is right whatever was missed.
   */
  update(renderer: WebGPURenderer, time: number, run = true) {
    this.time.value = time;

    if (!this.ready) {
      this.compiled ??= track(renderer.compileComputeAsync(this.passes)).then(
        () => {
          this.ready = true;
        }
      );

      return;
    }

    // In the frame's one compute pass; WebGPU orders its dispatches.
    if (run) computeWithFrame(renderer, this.passes);
  }

  private build() {
    const n = this.size;
    const half = n / 2;
    const count = this.cascades.length * n * n;

    this.h0 = instancedArray(count, "vec4");
    this.waves = instancedArray(count, "vec4");
    const a = [instancedArray(count, "vec4"), instancedArray(count, "vec4")];
    const b = [instancedArray(count, "vec4"), instancedArray(count, "vec4")];

    const spectrum = Fn(() => {
      const h0 = this.h0.element(instanceIndex);
      const wave = this.waves.element(instanceIndex);
      const phase = wave.z.mul(this.time);
      const e = vec2(cos(phase), sin(phase));
      // h0(k)·e^(-iωt) makes each mode e^(i(k·x - ωt)), which travels along
      // +k, i.e. downwind. The conjugate term keeps the surface real.
      const h = cmul(h0.xy, vec2(e.x, e.y.negate())).add(cmul(h0.zw, e));
      const ih = ci(h);

      const kx = wave.x;
      const kz = wave.y;
      const invK = wave.w;

      const dx = ih.mul(kx.mul(invK).negate());
      const dz = ih.mul(kz.mul(invK).negate());
      const dydx = ih.mul(kx);
      const dydz = ih.mul(kz);
      const dxdx = h.mul(kx.mul(kx).mul(invK));
      const dzdz = h.mul(kz.mul(kz).mul(invK));
      const dxdz = h.mul(kx.mul(kz).mul(invK));

      // Real-valued outputs, so pack pairs as X + iY.
      a[0].element(instanceIndex).assign(vec4(dx.add(ci(h)), dz.add(ci(dydx))));
      b[0]
        .element(instanceIndex)
        .assign(vec4(dydz.add(ci(dxdx)), dzdz.add(ci(dxdz))));
    })().compute(count);

    this.passes.push(spectrum);

    // A workgroup owns a whole row, then in the next dispatch a whole
    // column. Each lane computes one butterfly at every Stockham stage.
    // Only the first read and last write touch the full cascade buffers.
    const stages = Math.log2(n);

    // Transpose on the way out so both dispatches read consecutive
    // values. The second transpose restores the original orientation.
    for (const from of [0, 1]) {
      const to = 1 - from;

      const pass = Fn(() => {
        const line = workgroupId.x.mod(uint(n));
        const base = workgroupId.x.sub(line).mul(uint(n));
        const j = localId.x;
        const index = (i) => workgroupId.x.mul(uint(n)).add(i);
        const transposed = (i) => base.add(i.mul(uint(n))).add(line);

        // Two alternating lines per packed field. A single barrier per
        // stage suffices because the next writes use the other line.
        const fields = [a, b].map((buffer) => ({
          buffer,
          lines: [workgroupArray("vec4", n), workgroupArray("vec4", n)],
        }));

        for (let stage = 0; stage < stages; stage++) {
          const ns = 2 ** stage;
          const k = j.mod(uint(ns));
          const angle = float(k).mul(Math.PI / ns);
          const w = vec2(cos(angle), sin(angle));

          const out = j
            .div(uint(ns))
            .mul(uint(ns * 2))
            .add(k);

          const last = stage === stages - 1;

          for (const { buffer, lines } of fields) {
            // Three's workgroup array types omit element().
            const source: any =
              stage === 0 ? buffer[from] : lines[(stage - 1) % 2];

            const target: any = last ? buffer[to] : lines[stage % 2];

            const read = (i): Complex =>
              source.element(stage === 0 ? index(i) : i);

            const write = (i, value) =>
              target.element(last ? transposed(i) : i).assign(value);

            const v0 = read(j).toVar();
            const v1 = read(j.add(uint(half)));

            const t = (
              ns === 1 ? v1 : vec4(cmul(v1.xy, w), cmul(v1.zw, w))
            ).toVar();

            write(out, v0.add(t));
            write(out.add(uint(ns)), v0.sub(t));
          }

          if (!last) workgroupBarrier();
        }
      })().compute(count / 2, [half]);

      this.passes.push(pass);
    }

    // The FFT no longer reads its other pair of buffers. Ping-pong
    // derivative levels through those, keeping the original cascade stride.
    // Each dispatch finishes its writes before the next level reads them.
    const scratch = [a[1], b[1]];
    this.cascades.forEach((_, c) => {
      const assemble = Fn(() => {
        const x = instanceIndex.mod(uint(n));
        const z = instanceIndex.div(uint(n));
        const i = instanceIndex.add(uint(c * n * n));

        // Undo the half-period shift from centring the spectrum.
        const sign = select(
          x.add(z).mod(uint(2)).equal(uint(0)),
          float(1),
          float(-1)
        );

        const p = a[0].element(i).mul(sign);
        const q = b[0].element(i).mul(sign);
        const lambda = this.choppiness;

        // p = (dx, dy, dz, dy/dx)   q = (dy/dz, dx/dx, dz/dz, dx/dz)
        const dxdx = q.y.mul(lambda);
        const dzdz = q.z.mul(lambda);
        const dxdz = q.w.mul(lambda);
        const jacobian = dxdx.add(1).mul(dzdz.add(1)).sub(dxdz.mul(dxdz));

        // The slope of the surface as displaced: the height's change over
        // how far apart the choppiness leaves the points.
        const slope = clamp(
          vec2(p.w, q.x).div(max(vec2(dxdx, dzdz).add(1), LEAST_STRETCH)),
          -STEEPEST,
          STEEPEST
        );

        const texel = ivec2(int(x), int(z));
        const derivatives = vec4(slope, jacobian, slope.dot(slope)).toVar();
        textureStore(
          this.displacement[c],
          texel,
          vec4(p.x.mul(lambda), p.y, p.z.mul(lambda), 1)
        );
        textureStore(this.derivatives[c], texel, derivatives);

        if (OWN_MIPS) scratch[0].element(i).assign(derivatives);
      })().compute(n * n);

      this.passes.push(assemble);
    });

    if (!OWN_MIPS) return;

    for (let level = 1; level <= stages; level++) {
      const size = n >> level;
      const texels = size * size;
      const count = this.cascades.length * texels;

      const mip = Fn(() => {
        // A dispatch is whole groups of 64: past the smaller levels' few
        // texels there's nothing to write.
        If(instanceIndex.lessThan(uint(count)), () => {
          const cascade = instanceIndex.div(uint(texels));
          const rest = instanceIndex.mod(uint(texels));
          const x = rest.mod(uint(size));
          const z = rest.div(uint(size));
          const base = cascade.mul(uint(n * n));

          const over = (dx: number, dz: number) =>
            scratch[(level - 1) % 2].element(
              base
                .add(
                  z
                    .mul(2)
                    .add(uint(dz))
                    .mul(uint(size * 2))
                )
                .add(x.mul(2).add(uint(dx)))
            );

          const mean = over(0, 0)
            .add(over(1, 0))
            .add(over(0, 1))
            .add(over(1, 1))
            .mul(0.25)
            .toVar();

          if (level < stages)
            scratch[level % 2].element(base.add(rest)).assign(mean);

          this.derivatives.forEach((derivatives, c) => {
            If(cascade.equal(uint(c)), () => {
              textureStore(
                derivatives,
                ivec2(int(x), int(z)),
                mean
              ).setMipLevel(level);
            });
          });
        });
      })().compute(count);

      this.passes.push(mip);
    }
  }

  dispose() {
    for (const t of [...this.displacement, ...this.derivatives]) t.dispose();
  }
}
