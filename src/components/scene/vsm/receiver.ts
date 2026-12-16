import {
  type Node,
  type NodeMaterial,
  StorageBufferAttribute,
  Matrix4,
  Vector3,
} from "three/webgpu";
import {
  Fn,
  If,
  exp2,
  float,
  floor,
  fract,
  length,
  log2,
  max,
  mix,
  storage,
  uint,
  uvec2,
  ivec2,
  normalWorld,
  positionWorld,
  uniform,
  vec4,
} from "three/tsl";
import { switchedOff } from "../stats";
import { perRenderer } from "../rendererResources";
import { LAST_DEPTH_DRAWN } from "../lastDepth";
import {
  BASE,
  FULL,
  WORLD,
  CAPACITY,
  COUNT,
  RADIUS,
  INNER,
  LEVELS,
  PAGE,
  REACH,
  SIDE,
} from "./pages";

const params = new URLSearchParams(globalThis.location?.search);

// Round to the nearest depth instead of filtering for the optional one-tap trial.
const singleTap = WORLD && params.get("vsmTaps") === "1";

export const VIRTUAL =
  LAST_DEPTH_DRAWN &&
  params.has("vsm") &&
  !switchedOff("multidraw") &&
  !switchedOff("buildingpool");

// Let the same resident pages cover a few frames during an orbit.
// ?vsm=1 requests feedback on every changed frame.
export const FEEDBACK_INTERVAL = params.get("vsm") === "1" ? 1 : 3;

function createAtlas() {
  const tags = new StorageBufferAttribute(new Float32Array(COUNT * 4), 4);
  const table = storage(tags, "vec4", COUNT).toReadOnly();
  const count = CAPACITY * (PAGE * PAGE + Number(FULL));
  const depth = new StorageBufferAttribute(new Float32Array(count), 1);
  const pool = storage(depth, "float", count).toReadOnly();
  const basis = uniform(new Matrix4());
  const eye = uniform(new Vector3());

  const grid = uniform(new Vector3(0, 0, 1));

  const sample = Fn((builder) => {
    // SAFETY: Three's shadow pass accepts a world-space vec3 here. Flights
    // use the same offset when casting and receiving.
    const world = ((builder.material as NodeMaterial)
      .receivedShadowPositionNode || positionWorld) as Node<"vec3">;

    const distance = length(world.sub(eye));

    const lod = log2(max(distance.div(RADIUS * BASE), 1))
      .ceil()
      .clamp(0, LEVELS - 1);

    // Make the grid choice once. Inlining it into each select duplicates
    // the projection and LOD calculations throughout the generated WGSL.
    const local = basis.mul(vec4(world, 1)).xy.sub(grid.xy).div(grid.z);

    const inside = local.x
      .min(local.y)
      .greaterThanEqual(0)
      .and(max(local.x, local.y).lessThan(SIDE));

    const level = (FULL ? float(LEVELS) : lod).toVar();
    const width = (FULL ? grid.z : exp2(level).mul(BASE)).toVar();

    if (FULL) {
      If(inside.not(), () => {
        level.assign(lod);
        width.assign(exp2(level).mul(BASE));
      });
    }

    const texel = width.div(INNER);
    const p = basis.mul(vec4(world.add(normalWorld.mul(texel)), 1)).toVar();
    const uv = p.xy.div(width).toVar();

    if (FULL) {
      If(inside, () => {
        uv.assign(
          p.xy
            .sub(grid.xy)
            .div(width)
            .clamp(0, SIDE - 0.0001)
        );
      });
    }

    const cell = floor(uv).toVar();

    if (WORLD) {
      If(inside, () => {
        cell.addAssign(grid.xy.div(grid.z).round());
      });
    }

    // Convert through signed integers before wrapping negative cells.
    const slot = uvec2(ivec2(cell));
    const mask = uint(SIDE - 1);

    const address = uint(level)
      .mul(uint(SIDE * SIDE))
      .add(slot.y.bitAnd(mask).mul(uint(SIDE)))
      .add(slot.x.bitAnd(mask));

    const tag = table.element(address).toVar();
    const lit = float(1).toVar();

    If(
      tag.w.greaterThan(0).and(tag.x.equal(cell.x)).and(tag.y.equal(cell.y)),
      () => {
        // Only the building rasteriser fills the one-texel gutter.
        const at = fract(uv).mul(INNER).add(0.5).toVar();

        if (FULL) {
          If(inside, () => {
            at.assign(at.clamp(1, INNER - 0.0001));
          });
        }

        const ij = uvec2(singleTap ? at.add(0.5) : at);

        const first = uint(tag.z)
          .mul(uint(PAGE * PAGE))
          .add(ij.y.mul(uint(PAGE)))
          .add(ij.x);

        const z = float(0.5).add(p.z.add(texel.mul(0.6)).div(2 * REACH));
        const read = (offset: number) => pool.element(first.add(uint(offset)));

        if (singleTap) {
          lit.assign(read(0).lessThanEqual(z).select(1, 0));
        } else {
          // Compare all four depths together before interpolating visibility.
          const depths = vec4(read(0), read(1), read(PAGE), read(PAGE + 1));

          const v = depths
            .lessThanEqual(vec4(z))
            .select(vec4(1), vec4(0))
            .toVar();

          const f = fract(at);
          lit.assign(mix(mix(v.x, v.y, f.x), mix(v.z, v.w, f.x), f.y));
        }
      }
    );

    return lit;
  })();

  return { tags, table, depth, basis, eye, grid, sample };
}

export const atlasFor = perRenderer(createAtlas, ({ tags, depth }) => {
  tags.dispose();
  depth.dispose();
});
