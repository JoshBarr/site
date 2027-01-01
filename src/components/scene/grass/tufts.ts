import {
  BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshLambertNodeMaterial,
  MeshStandardNodeMaterial,
  type Node,
  type StorageBufferNode,
  DoubleSide,
  Vector4,
} from "three/webgpu";
import {
  attribute,
  cameraPosition,
  clamp,
  cos,
  dot,
  float,
  floor,
  Fn,
  fract,
  hash,
  If,
  instancedArray,
  instanceIndex,
  int,
  max,
  mix,
  normalize,
  positionGeometry,
  sin,
  smoothstep,
  time,
  texture,
  transformNormalToView,
  packSnorm2x16,
  packUnorm2x16,
  uniformArray,
  unpackSnorm2x16,
  unpackUnorm2x16,
  uvec4,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { random } from "../random";
import { VERTICAL_SCALE } from "../terrain/scale";
import {
  grassLength,
  growth,
  growthTone,
  landCover,
  openGround,
  reliefTone,
  shrubMap,
  type SurfaceMaps,
} from "../terrain/surface";
import { wateredTone, yardAt } from "../terrain/yards";
import { treeWind } from "../trees/material";
import { MAX_WIND } from "../vegetation/wind";
import { clumpTexture } from "./clump";
import { CELLS, SAMPLES } from "./ground";

// Tufts of grass, for where the camera's down among it. The terrain
// paints grass at every distance (terrain/surface.ts); these stand up out of
// that, in its tones, so that near ground has an edge and a depth to it.
//
// The GPU plants them. A chunk's ground is read off the terrain's tiles into
// a few numbers a metre, and a compute shader asks the terrain's own maps, by
// the same functions, what grows at each tuft: what it stands in and the
// tone it's to be are the ground's, with nothing to keep in step.

// The two fields share the planting shader and the same number of terrain
// samples per chunk. A card chunk covers four times the area with fewer plants.
export const BLADES = {
  spacing: 1,
  slots: 208,
  tufts: 1024,
  near: 9,
  far: 48,
  thinning: 3,
  cards: false,
};

export const CARDS = {
  spacing: 2,
  slots: 432,
  tufts: 384,
  near: 48,
  far: 152,
  thinning: 1.65,
  cards: true,
};

export type GrassLevel = typeof BLADES;

/** Chunks planted per frame per level. */
export const PLANTED = 4;

/** Tufts drawn at once, at most. */
const DRAWN = 32768;

/** A tuft's height, m, where it's neither rank nor thin. */
const HEIGHT = 0.36;
const MOWN_HEIGHT = 0.105;

const BLADE_COUNT = 13;

/** What a tuft's packed numbers are shares of: its height over the lowest
 * ground in the chunk, m, its size, m, and the slope, m in a metre. */
const RISE = 64;
const TALLEST = 1;
const STEEPEST = 4;

// Three's types give packing and unpacking the one type, which is neither's.
// SAFETY: two numbers pack into a word (PackFloatNode).
const word = (packed: Node) => packed as Node<"uint">;

// SAFETY: and a word unpacks into two (UnpackFloatNode).
const pair = (unpacked: Node) => unpacked as Node<"vec2">;

/** How many of a chunk's tufts are drawn from `distance`, m. */
export function tuftsFrom(
  distance: number,
  { near, far, tufts, thinning }: GrassLevel
) {
  const beyond = (distance - near) / (far - near);

  if (beyond >= 1) return 0;

  return Math.ceil(tufts * (1 - Math.max(beyond, 0)) ** thinning);
}

/**
 * A tuft a metre high about its foot, of bent blades: position, and `blade`,
 * how far up its blade a point is and the blade's own tone.
 */
function tuftGeometry() {
  const position: number[] = [];
  const blade: number[] = [];
  const lawn: number[] = [];
  const index: number[] = [];

  for (let i = 0; i < BLADE_COUNT; i++) {
    const roll = (salt: number) => random(i * 7 + salt);
    const turn = (i + roll(0)) * 2.39996;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const foot = 0.04 + 0.3 * roll(1);
    // The outer blades lie further over, and no higher for it.
    const lean = 0.15 + 0.95 * roll(2);
    const height = 1.05 - 0.6 * lean * roll(3);
    const width = 0.035 + 0.027 * roll(4);
    const tone = 0.78 + 0.44 * roll(5);
    const from = position.length / 3;

    // On a lawn the blades are clipped level and grow across the whole
    // patch. A tight bundle of short stems reads as rows of little weeds.
    const radius = 1.75 * Math.sqrt((i + 0.5) / BLADE_COUNT);
    const angle = i * 2.39996;
    const rootX = radius * Math.cos(angle);
    const rootZ = radius * Math.sin(angle);

    const point = (out: number, y: number, side: number, up: number) => {
      position.push(c * out - s * side, y, s * out + c * side);
      const bend = lean * up * up * 0.55;
      lawn.push(
        rootX + c * bend - s * side * 2.7,
        up * 1.16 - 0.16,
        rootZ + s * bend + c * side * 2.7
      );
      blade.push(up, tone);
    };

    // A kite, narrow at the foot and widest where it bends.
    point(foot * 0.6, -0.08, 0, 0);
    point(foot + lean * 0.34, height * 0.55, -width, 0.55);
    point(foot + lean * 0.34, height * 0.55, width, 0.55);
    point(foot + lean, height, 0, 1);
    index.push(from, from + 1, from + 2, from + 2, from + 1, from + 3);
  }

  return {
    position: new Float32Array(position),
    lawn: new Float32Array(lawn),
    blade: new Float32Array(blade),
    index: new Uint16Array(index),
  };
}

export function createTufts(maps: SurfaceMaps, level: GrassLevel) {
  const { spacing, slots: SLOTS, tufts: TUFTS, cards } = level;
  const CHUNK = CELLS * spacing;
  // Each tuft, two numbers to a word: where in its chunk it is; how far up
  // and how tall (negative for a lawn and 0 for none), its tone and its sky,
  // and the ground's slope to the east and south.
  const plants = instancedArray(SLOTS * TUFTS, "uvec4");
  // Each chunk's north-west corner and its lowest ground.
  const corners = instancedArray(SLOTS, "vec4");

  // What's to be planted: chunks' north-west corners, their slots and their
  // lowest ground, and the rest of the ground there (./ground.ts).
  const jobs = Array.from({ length: PLANTED }, () => new Vector4(0, 0, -1, 0));
  const ground = new Float32Array(PLANTED * SAMPLES * SAMPLES * 4);
  const asked = uniformArray(jobs, "vec4");
  const under = instancedArray(ground, "vec4");

  const plant = Fn(() => {
    const which = int(instanceIndex).div(TUFTS).toVar();
    const nth = int(instanceIndex).mod(TUFTS).toVar();
    const job: any = asked.element(which);

    If(job.z.greaterThanEqual(0), () => {
      const slot = int(job.z);
      const id = slot.mul(TUFTS).add(nth);
      // Hash signed grid coordinates before conversion to uint, so the
      // negative half of the map doesn't collapse to a single pattern.
      const seed = hash(int(job.x).mul(65536).add(int(job.y)).add(spacing));

      // Any first few of them are spread evenly (Roberts' R2 sequence), so a
      // chunk thins with distance and doesn't show it.
      // Jitter the sequence to break up rows in flat fields.
      const jitter = vec2(hash(nth.mul(2)), hash(nth.mul(2).add(1))).mul(
        cards ? 0.05 : 0.024
      );

      const at = fract(
        vec2(0.7548776662, 0.569840291)
          .mul(float(nth))
          .add(vec2(seed, seed.mul(7.13)))
          .add(jitter)
      )
        .mul(CHUNK)
        .toVar();

      const grid = at.div(spacing);
      const cell = floor(grid).toVar();
      const f = grid.sub(cell).toVar();

      const read = (x: number, y: number) =>
        under
          .element(
            which
              .mul(SAMPLES * SAMPLES)
              .add(int(cell.y).add(y).mul(SAMPLES))
              .add(int(cell.x).add(x))
          )
          .toVar();

      const [a, b, c, d] = [read(0, 0), read(1, 0), read(0, 1), read(1, 1)];
      const here = mix(mix(a, b, f.x), mix(c, d, f.x), f.y).toVar();

      const slope = vec2(
        mix(b.x.sub(a.x), d.x.sub(c.x), f.y),
        mix(c.x.sub(a.x), d.x.sub(b.x), f.x)
      )
        .mul(VERTICAL_SCALE / spacing)
        .toVar();

      const normal = normalize(vec3(slope.x.negate(), 1, slope.y.negate()));
      const world = job.xy.add(at).toVar();
      const relief = here.y;

      const cover = landCover(maps, {
        world,
        height: here.x,
        normal,
        relief,
        open: float(1),
      });

      const { urban, steep, uv } = cover;

      // The city's own paving, beds and lawns go over the rest.
      const yard = maps.yards
        ? yardAt(maps.yards, world)
        : { hard: float(0), lawn: float(0), watered: float(0) };

      const wild = yard.hard.add(yard.lawn).oneMinus();
      const forest = cover.forest.mul(wild);
      const shore = cover.shore.mul(wild);

      // Use the finer park boundaries even where a small lawn disappears
      // in the urban map. Leave woodland and steep banks as they were.
      const lawn = max(smoothstep(0.3, 0.7, here.w), yard.lawn).mul(
        smoothstep(0.84, 0.94, normal.y)
      );

      const grassy: any = [
        forest,
        max(urban.mul(lawn.oneMinus()), yard.hard),
        steep,
        shore,
      ].reduce(
        (left: any, other: any) => left.mul(float(1).sub(other)),
        here.z
      );

      const long = grassLength(maps.landcover, uv, normal);
      const patches = growth(maps.tone, world);
      const location = word(packUnorm2x16(at.div(CHUNK)));
      const own = hash(location);

      const rough = smoothstep(0.3, 0.8, long)
        .mul(mix(0.55, 1.35, patches))
        .mul(mix(0.6, 1.3, own))
        .mul(HEIGHT);

      const cut = mix(0.8, 1.2, own).mul(MOWN_HEIGHT);
      const height = smoothstep(0.35, 0.75, grassy).mul(mix(rough, cut, lawn));

      const tone = openGround(cover, shrubMap(maps.detail, world), yard.lawn)
        .mul(mix(growthTone(patches), 1, lawn))
        .mul(wateredTone(yard.watered.mul(cover.scrub.oneMinus())))
        .mul(reliefTone(relief));

      const sky = mix(0.3, 1, smoothstep(0.1, 0.6, relief));
      const rise = here.x.sub(job.w).mul(VERTICAL_SCALE).div(RISE);

      // A blade or two of it isn't worth drawing.
      const tall = height
        .greaterThan(mix(0.08, 0.04, lawn))
        .select(height, 0)
        .div(TALLEST);

      plants
        .element(id)
        .assign(
          uvec4(
            location,
            word(
              packSnorm2x16(
                vec2(rise, lawn.greaterThan(0.5).select(tall.negate(), tall))
              )
            ),
            word(packUnorm2x16(vec2(tone, sky))),
            word(packSnorm2x16(slope.div(STEEPEST)))
          )
        );
      If(nth.equal(0), () => {
        corners
          .element(slot)
          .assign(vec4(job.x, job.w.mul(VERTICAL_SCALE), job.y, 0));
      });
    });
  })().compute(PLANTED * TUFTS);

  const tuft = cards
    ? {
        lawn: null,
        position: new Float32Array([
          -1, -0.22, 0, 1, -0.22, 0, 1, 1.12, 0, -1, 1.12, 0,
        ]),
        blade: new Float32Array([0, 0, 0, 1, 1, 1, 1, 0]),
        index: new Uint16Array([0, 1, 2, 0, 2, 3]),
      }
    : tuftGeometry();

  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(tuft.position, 3));
  geometry.setAttribute("blade", new BufferAttribute(tuft.blade, 2));

  if (tuft.lawn)
    geometry.setAttribute("lawn", new BufferAttribute(tuft.lawn, 3));
  geometry.setIndex(new BufferAttribute(tuft.index, 1));

  const ids = new InstancedBufferAttribute(
    new Uint32Array(cards ? DRAWN * 2 : DRAWN),
    1
  );

  geometry.setAttribute("tuft", ids);
  geometry.instanceCount = 0;

  const clump = cards ? clumpTexture() : null;
  const material = tuftMaterial(plants, corners, level, clump);
  const mesh = new Mesh(geometry, material);
  mesh.name = cards ? "grass cards" : "tufts";
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.visible = false;

  return {
    mesh,
    geometry,
    ids,
    plant,
    jobs,
    ground,
    /** After writing to `jobs` and `ground`. */
    sendGround() {
      under.value.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      clump?.dispose();
      plant.dispose();

      for (const { value } of [plants, corners, under]) value.dispose();
    },
  };
}

function tuftMaterial(
  plants: StorageBufferNode<"uvec4">,
  corners: StorageBufferNode<"vec4">,
  level: GrassLevel,
  clump: ReturnType<typeof clumpTexture> | null
) {
  const { near, far, thinning, tufts: TUFTS } = level;
  const CHUNK = CELLS * level.spacing;
  const id = attribute<"uint">("tuft", "uint");
  const packed = plants.element(id).toVar();
  const corner = corners.element(id.div(TUFTS));
  const across = pair(unpackUnorm2x16(packed.x)).mul(CHUNK);
  const stands = pair(unpackSnorm2x16(packed.y)).toVar();
  const mown = stands.y.lessThan(0);
  const look = pair(unpackUnorm2x16(packed.z)).toVar();
  const slope = pair(unpackSnorm2x16(packed.w)).mul(STEEPEST).toVar();

  const site = corner.xyz
    .add(vec3(across.x, stands.x.mul(RISE), across.y))
    .toVar();

  // The second component is the tone on a blade, the horizontal UV on a card.
  const blade = attribute("blade", "vec2");
  const up = blade.x;

  // As tuftsFrom has it, each grows out of the ground as it's come up to.
  const share = float(id.mod(TUFTS)).add(0.5).div(TUFTS);
  const reach = mix(far, near, share.pow(1 / thinning));
  const away = site.distance(cameraPosition);

  const growing = stands.y
    .abs()
    .mul(TALLEST)
    .mul(smoothstep(reach, reach.mul(0.78), away));

  // The cards take over as the individual blades thin out.
  // The cut tips become subpixel sooner. Bring the cards in earlier
  // and broaden each patch a little as its neighbours thin out.
  const size = clump
    ? growing.mul(
        mown.select(
          smoothstep(7, 19, away).mul(mix(1, 1.45, smoothstep(16, 55, away))),
          smoothstep(12, 31, away)
        )
      )
    : growing;

  const shape = clump
    ? positionGeometry
    : mown.select(attribute("lawn", "vec3"), positionGeometry);

  const turn = hash(packed.x.add(77)).mul(Math.PI * 2);
  const [c, s] = [cos(turn), sin(turn)];

  const spun = vec2(
    shape.x.mul(c).sub(shape.z.mul(s)),
    shape.x.mul(s).add(shape.z.mul(c))
  );

  // A vertical card faces the eye, with its base sheared onto the slope.
  const eye = cameraPosition.sub(site);
  const right = vec2(eye.z, eye.x.negate()).div(max(eye.xz.length(), 0.01));
  const skew = right.add(vec2(right.y, right.x.negate()).mul(s.mul(0.85)));

  const flat = clump
    ? skew.mul(shape.x.mul(size).mul(mown.select(3.2, 1.21)))
    : spun.mul(size);

  // Leaned over by the wind, and nodding in it, each in its own time: in
  // step, they'd be waves running over the hill.
  const nod = sin(time.mul(2.4).add(turn))
    .mul(0.35)
    .add(sin(time.mul(5.3).add(turn.mul(3))).mul(0.18))
    .add(0.65);

  const blown = clamp(treeWind, -MAX_WIND, MAX_WIND)
    .mul(up.mul(up).mul(size).mul(0.045))
    .mul(nod);

  // Match the ground's specular response at grazing angles.
  const material = clump
    ? new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 0.9 })
    : new MeshLambertNodeMaterial({ side: DoubleSide });

  material.positionNode = site.add(
    vec3(
      flat.x.add(blown.x),
      // Its foot's on the slope.
      shape.y.mul(size).add(dot(flat, slope)),
      flat.y.add(blown.y)
    )
  );

  if (clump) {
    const uv = varying(
      vec2(turn.greaterThan(Math.PI).select(blade.y, float(1).sub(blade.y)), up)
    );

    const leaf = texture(clump, uv);
    const tilt = leaf.gb.sub(0.5).mul(0.56).sub(varying(slope));
    material.normalNode = transformNormalToView(
      normalize(vec3(tilt.x, 1, tilt.y))
    );

    // Keep the gaps between blades as the picture shrinks.
    material.alphaToCoverage = true;
    material.maskNode = Fn((builder) =>
      leaf.a.greaterThan(builder.renderer.currentSamples > 1 ? 0.1 : 0.42)
    )();
    material.opacityNode = smoothstep(0.1, 0.8, leaf.a);
    material.colorNode = vec3(varying(look.x).mul(leaf.r).mul(1.83));
    material.aoNode = varying(look.y.mul(mix(0.8, 1, up)));

    return material;
  }

  // Light the blades like the ground with a little of each one's facing.
  const tilt = spun.mul(mown.select(0.18, 0.5)).sub(slope);

  const facing = normalize(vec3(tilt.x, 1, tilt.y));

  material.normalNode = transformNormalToView(varying(facing));

  // The feet are in each other's shade, and the tips dry and pale.
  const shade: any = varying(
    vec2(
      look.x
        .mul(blade.y)
        .mul(mix(mown.select(0.85, 0.5), mown.select(1.7, 1.55), up)),
      look.y.mul(mix(mown.select(0.75, 0.35), 1, up))
    )
  );

  material.colorNode = vec3(shade.x);
  material.aoNode = max(shade.y, 0);

  return material;
}
