import {
  DataTexture,
  FloatType,
  NearestFilter,
  type Node,
  RGBAFormat,
  Vector2,
  Vector3,
} from "three/webgpu";
import {
  Break,
  Fn,
  If,
  Loop,
  abs,
  cameraPosition,
  diffuseColor,
  dot,
  float,
  int,
  ivec2,
  max,
  normalWorld,
  positionWorld,
  smoothstep,
  textureLoad,
  uniform,
  vec3,
} from "three/tsl";
import { perRenderer, rendererNode } from "../rendererResources";
import {
  DIRECTIONS,
  LightWalls,
  lightVisibility,
  packShadows,
  WORDS,
} from "./lightOcclusion";
import { switchedOff } from "../stats";

// World-space bins, shared by the forward materials and the haze compute
// pass. Four strongest sources per cell, in a single unfiltered lookup.
// Rows 64–95 hold two RGBA texels per light, followed by shadow data.
// Zero ends a list.
const SIDE = 64;
const CELL = 5;
const BINS = SIDE * SIDE;
const CAPACITY = 1024;
const REACH = 130;

/** How far a head lamp's beam goes, m: the furthest of any of them. */
const BEAM = 32;

/**
 * How sharply a wet road mirrors a lamp (a Blinn-Phong power), and how
 * brightly, as many times what it scatters.
 */
const GLOSS = 180;
const GLINT = 400;

/** No surface further from the eye than this is lit by any of them, m. */
export const SPILL_REACH = REACH + BEAM;
const SHADOW_START = (BINS + CAPACITY * 2) * 4;

export const HEAD = 1,
  TAIL = 2,
  POLE = 3,
  WINDOW = 4;

export class LightGrid {
  readonly data: Float32Array;
  private readonly scores = new Float32Array(BINS * 4);
  readonly eye = new Vector3();
  readonly corner = new Vector2();
  enabled = false;
  count = 0;
  moving = false;
  private windows = 0;
  readonly walls: LightWalls[] = [];
  readonly cars = new LightWalls();
  readonly depth = new Uint8Array(DIRECTIONS * CAPACITY);
  private readonly stationary = new Float32Array(7 * CAPACITY);
  private readonly lastWalls: LightWalls[] = [];
  constructor(readonly occlusion = true) {
    this.data = new Float32Array(
      SHADOW_START + (occlusion ? WORDS * CAPACITY : 0)
    );
  }

  // Once all sources and occluders have been submitted, independent of
  // the mounting order of traffic, buildings and street lighting.
  shadows() {
    if (!this.occlusion || !this.count) return;
    // A stationary window or pole can keep its row while traffic changes.
    // Tile arrivals invalidate all rows, as do replaced pool ranges.
    const last = this.lastWalls;

    if (
      last.length !== this.walls.length ||
      this.walls.some((walls, i) => walls !== last[i])
    ) {
      this.stationary.fill(0);
      last.length = 0;

      for (const walls of this.walls) last.push(walls);
    }

    const cache = this.stationary;
    const p = this.data;

    for (let id = 1; id <= this.count; id++) {
      const i = (BINS + id * 2) * 4;
      const kind = p[i + 3];
      const slot = id * 7;
      const car = kind === HEAD || kind === TAIL;

      if (
        !car &&
        cache[slot + 3] === kind &&
        cache[slot] === p[i] &&
        cache[slot + 1] === p[i + 1] &&
        cache[slot + 2] === p[i + 2] &&
        cache[slot + 4] === p[i + 4] &&
        cache[slot + 5] === p[i + 5] &&
        cache[slot + 6] === p[i + 6]
      )
        continue;

      for (let k = 0; k < 7; k++) cache[slot + k] = p[i + k];
      this.depth.fill(255, id * DIRECTIONS, (id + 1) * DIRECTIONS);

      const radius =
        kind === HEAD ? BEAM : kind === POLE ? 18 : kind === TAIL ? 4 : 6;

      const down = kind === POLE ? 5 : kind === WINDOW ? 2 : 0.4;

      const sources = this.walls;

      for (let k = 0; k < sources.length + (car ? 1 : 0); k++) {
        const walls = k === sources.length ? this.cars : sources[k];
        walls.cast(
          this.depth,
          id * DIRECTIONS,
          p[i],
          p[i + 1],
          p[i + 2],
          radius,
          p[i + 6],
          down,
          p[i + 4],
          p[i + 5],
          kind === HEAD
        );
      }
    }
  }

  begin(eye: Vector3, enabled: boolean) {
    if (this.count) {
      this.data.fill(0, 0, BINS * 4);
      this.scores.fill(0);
    }

    this.walls.length = 0;

    if (!enabled && this.lastWalls.length) {
      this.lastWalls.length = 0;
      this.stationary.fill(0);
    }

    this.cars.clear();
    this.enabled = enabled;
    this.moving = false;
    this.count = this.windows = 0;
    this.eye.copy(eye);
    this.corner.set(
      Math.floor(eye.x / CELL) - SIDE / 2,
      Math.floor(eye.z / CELL) - SIDE / 2
    );
  }

  add(
    kind: number,
    x: number,
    y: number,
    z: number,
    dx: number,
    dz: number,
    grade: number,
    power: number
  ) {
    if (!this.enabled || power <= 0 || this.count >= CAPACITY - 1) return;
    const window = kind === WINDOW;
    const reach = window ? 68 : REACH;

    const d2 =
      (x - this.eye.x) ** 2 + (y - this.eye.y) ** 2 + (z - this.eye.z) ** 2;

    if (d2 >= reach * reach || (window && this.windows >= 576)) return;

    if (window) this.windows++;
    power *= Math.min(1, (1 - d2 / (reach * reach)) * 2);
    const id = ++this.count;
    const at = (BINS + id * 2) * 4;
    const p = this.data;
    p[at] = x;
    p[at + 1] = y;
    p[at + 2] = z;
    p[at + 3] = kind;
    p[at + 4] = dx;
    p[at + 5] = dz;
    p[at + 6] = grade;
    p[at + 7] = power;
    const head = kind === HEAD;

    if (head || kind === TAIL) this.moving = true;
    const radius = head ? BEAM : kind === POLE ? 18 : window ? 6 : 4;

    const cx = x / CELL - this.corner.x,
      cz = z / CELL - this.corner.y;

    const r = radius / CELL;

    for (
      let j = Math.max(0, Math.floor(cz - r));
      j <= Math.min(SIDE - 1, cz + r);
      j++
    ) {
      for (
        let i = Math.max(0, Math.floor(cx - r));
        i <= Math.min(SIDE - 1, cx + r);
        i++
      ) {
        const u = (i + 0.5 - cx) * CELL,
          v = (j + 0.5 - cz) * CELL;

        const along = u * dx + v * dz;
        const across = Math.abs(u * dz - v * dx);

        if (kind !== POLE && along < -3.54) continue;

        if (head && across > 5.5 + Math.max(0, along) * 0.32) continue;
        const distance = Math.sqrt(u * u + v * v);

        if (distance > radius + 3.54) continue;

        const score =
          (power * (head ? 2 : 1)) / (1 + (distance / radius) ** 2 * 5);

        const base = (j * SIDE + i) * 4;
        let k = base + 3;

        if (this.scores[k] >= score) continue;

        while (k > base && this.scores[k - 1] < score) {
          this.scores[k] = this.scores[k - 1];
          p[k] = p[k - 1];
          k--;
        }

        this.scores[k] = score;
        p[k] = id;
      }
    }
  }
}

export const localLightsFor = perRenderer(
  () => {
    const grid = new LightGrid(!switchedOff("lightshadows"));

    const map = new DataTexture(
      grid.data,
      SIDE,
      grid.data.length / (4 * SIDE),
      RGBAFormat,
      FloatType
    );

    map.magFilter = map.minFilter = NearestFilter;
    map.needsUpdate = true;
    const corner = uniform(grid.corner);
    const active = uniform(0);
    let moving = false;

    return {
      grid,
      map,
      corner,
      active,
      get refresh() {
        return moving || grid.moving;
      },
      publish() {
        moving = active.value === 2;
        active.value = grid.moving ? 2 : grid.count ? 1 : 0;

        if (grid.count) {
          map.needsUpdate = true;

          if (grid.occlusion) {
            grid.shadows();
            packShadows(grid.depth, grid.data, SHADOW_START, grid.count);
          }
        }
      },
    };
  },
  ({ map }) => map.dispose()
);

// Local axes are horizontal forward, right and height above the road's
// tangent. One pair of dipped beams per vehicle, separating at the bumper
// and overlapping further ahead. Only scattered light uses the view ray.
// `wet`, 0..1, is how much of a mirror the surface is for the rain on it, and
// `facing` the normal to turn lamps behind it away by, if not the material's.
export function localLightAt(
  field: ReturnType<typeof localLightsFor>,
  point,
  ray?,
  wet: Node<"float"> | null = null,
  facing: Node<"vec3"> | null = null
) {
  const { active, corner, map } = field;
  const sum = vec3(0).toVar();
  // A road's normal takes some working out. Left to be asked for in the
  // loop, it'd be worked out there and again for the rest of the material.
  const normal = wet ? normalWorld.toVar() : normalWorld;
  const cell = point.xz.div(CELL).floor().sub(corner);
  If(
    active
      .greaterThan(0)
      .and(cell.greaterThanEqual(0).all())
      .and(cell.lessThan(SIDE).all()),
    () => {
      const ids = textureLoad(map, ivec2(cell)).toVar();
      Loop(4, ({ i }) => {
        // SAFETY: WGSL and GLSL allow dynamic indexing of a vec4.
        const id = int((ids as any).element(i));
        If(id.equal(0), () => {
          Break();
        });

        const texel = ivec2(
          id.mod(SIDE / 2).mul(2),
          id.div(SIDE / 2).add(SIDE)
        );

        const a = textureLoad(map, texel).toVar();
        const b = textureLoad(map, texel.add(ivec2(1, 0))).toVar();
        const d = point.sub(a.xyz).toVar();
        const dist2 = dot(d, d).toVar();
        const along = dot(d.xz, b.xy).toVar();
        const amount = float(0).toVar();
        const colour = vec3(1, 0.94, 0.82).toVar();
        If(a.w.equal(HEAD), () => {
          const side = abs(d.x.mul(b.y).sub(d.z.mul(b.x)));
          const spread = max(0, along).mul(0.23).add(0.62);
          const cone = abs(side.sub(0.64)).div(spread);
          const up = d.y.sub(along.mul(b.z));

          const cutoff = smoothstep(
            -0.12,
            0.14,
            up.add(along.mul(0.019))
          ).oneMinus();

          const shape = smoothstep(0.16, 1, cone)
            .oneMinus()
            .mul(cutoff)
            .mul(smoothstep(-2.1, -0.82, up))
            .mul(smoothstep(0, 1.6, along))
            .mul(smoothstep(14, 32, along).oneMinus());

          amount.assign(shape.mul(2.4).div(dist2.mul(0.009).add(1)));

          if (ray)
            amount.mulAssign(
              max(dot(ray.xz, b.xy).negate(), 0).pow(6).mul(5).add(1)
            );
        })
          .ElseIf(a.w.equal(POLE), () => {
            const down = d.y.negate();
            amount.assign(
              smoothstep(0, 2, down)
                .mul(
                  smoothstep(
                    0.18,
                    1.6,
                    d.xz.length().div(max(1, down))
                  ).oneMinus()
                )
                .mul(smoothstep(110, 324, dist2).oneMinus())
                .mul(1.4)
                .div(dist2.mul(0.025).add(1))
            );
          })
          .Else(() => {
            const tail = a.w.equal(TAIL);
            colour.assign(tail.select(vec3(1, 0.045, 0.015), vec3(0.8)));
            amount.assign(
              smoothstep(0, 0.65, along)
                .mul(smoothstep(2, tail.select(16, 36), dist2).oneMinus())
                .div(dist2.mul(0.27).add(1))
            );
          });

        if (!ray) {
          // A grazing beam still lights asphalt. Reject back faces and the
          // underside of decks above a lamp.
          const incidence = dot(normal, d).negate().div(max(0.1, dist2.sqrt()));

          if (wet) {
            // Wet seal mirrors a street lamp or a window toward the eye,
            // drawn out along the sight line as the half vector has it.
            // Vehicles' are laid on the road (../traffic/streaks.ts).
            If(
              wet.greaterThan(0).and(a.w.equal(POLE).or(a.w.equal(WINDOW))),
              () => {
                const view = cameraPosition.sub(point).normalize().toVar();

                const half = view
                  .sub(d.div(max(0.1, dist2.sqrt())))
                  .normalize()
                  .toVar();

                const mirrored = dot(view, half)
                  .saturate()
                  .oneMinus()
                  .pow(5)
                  .mul(0.96)
                  .add(0.04);

                amount.mulAssign(
                  dot(normal, half)
                    .saturate()
                    .pow(GLOSS)
                    .mul(mirrored)
                    .mul(GLINT)
                    .mul(wet)
                    .add(1)
                );
              }
            );
          }

          const reached = facing
            ? dot(facing, d).negate().div(max(0.1, dist2.sqrt()))
            : incidence;

          amount.mulAssign(
            smoothstep(-0.015, 0.05, reached).mul(incidence.mul(0.65).add(0.35))
          );
        }

        if (field.grid.occlusion) {
          If(amount.greaterThan(0).and(dist2.greaterThan(0.04)), () => {
            amount.mulAssign(
              lightVisibility(map, id, d, SHADOW_START / (4 * SIDE))
            );
          });
        }

        sum.addAssign(colour.mul(amount.mul(b.w)));
      });
    }
  );

  return sum;
}

export function spill(
  albedo: Node<"vec3"> = diffuseColor.rgb,
  wet: Node<"float"> | null = null,
  facing: Node<"vec3"> | null = null
) {
  if (
    typeof location === "undefined" ||
    switchedOff("spill") ||
    switchedOff("locallights")
  )
    return vec3(0);

  return rendererNode((renderer) =>
    Fn(() => {
      const light = localLightAt(
        localLightsFor(renderer),
        positionWorld,
        undefined,
        wet,
        facing
      );

      return light.mul(albedo);
    })()
  );
}
