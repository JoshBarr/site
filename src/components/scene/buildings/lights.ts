import {
  AdditiveBlending,
  BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Sprite,
  SpriteNodeMaterial,
} from "three/webgpu";
import {
  attribute,
  cameraPosition,
  exp,
  float,
  hash,
  log,
  max,
  mix,
  normalize,
  select,
  smoothstep,
  sqrt,
  step,
  uv,
  varying,
} from "three/tsl";
import { REFLECTION_LAYER } from "../environment";
import { hazeTransmittance } from "../haze";
import { devicePixelAngle, pixelAngle } from "../landmarks/common";
import { InstanceRuns, RangePool } from "../multiDraw";
import type { TileStorage } from "../world/memory";
import { sendRange } from "../upload";
import { switchedOff } from "../stats";
import type { LightData, TileFrame } from "./decode";
import {
  BAY,
  WINDOW_LIGHT,
  LAMP_GLOW,
  STREET_BUSIER,
  UNRESOLVED,
  WARM,
  WINDOW_BRIGHTNESS,
  WINDOW_GLOW,
  splitSeed,
  windowLights,
  windowShare,
} from "./wall";
import { STOREY } from "./seed";

// Buildings as points of light, or a stack up a tall one: from a few
// kilometres a lit house is a speck anyway, and a tower a column of light.
// The buildings a tile leaves out are only these; the ones it draws fade in
// as their windows get too small to draw. Each puts out what its windows
// would, so the city's glow holds as tiles swap levels; it's spread over a
// few pixels so it doesn't crawl as the camera moves.

/** Never smaller than this many pixels across. */
const MIN_PIXELS = 2.5;

/** Glow profile exp(-FALLOFF r²) to the sprite's edge, r = 1... */
const FALLOFF = 6;

/** ...which covers this much of the sprite's square. */
const PROFILE_AREA = (Math.PI / (4 * FALLOFF)) * (1 - Math.exp(-FALLOFF));

/**
 * The least light worth drawing, of the scene's own: a grey level or two on a
 * black screen. ?off=lighttrim draws every light out to its square's edge.
 */
const FAINTEST = 6e-4;

/**
 * Of what the windows would give out: a speck reads brighter than the same
 * light spread over a wall of windows, so they're held under to match.
 */
const BRIGHTNESS = 0.35;

/**
 * Wall a light stands for, m², eases off toward this: a tower's share in
 * one speck would flare far over the houses around it.
 */
const WALL_KNEE = 600;

function attributes({ position, info }: LightData) {
  return {
    position: new InstancedBufferAttribute(position, 3),
    info: new InstancedBufferAttribute(info, 4, true),
  };
}

/** A tile's lights on the standalone path. */
export function createLights(data: LightData, material: SpriteNodeMaterial) {
  return lightSprite(attributes(data), material);
}

function lightSprite(
  buffer: ReturnType<typeof attributes>,
  material: SpriteNodeMaterial
) {
  // Each sprite owns its quad so it can be disposed independently. The
  // geometry has the instances, not the sprite: three builds a shader for
  // each object with a count of its own, and shares this one.
  const geometry = new InstancedBufferGeometry();
  geometry.instanceCount = buffer.position.count;
  geometry.setIndex([0, 1, 2, 0, 2, 3]);

  const corners = new Float32Array([
    -0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0,
  ]);

  geometry.setAttribute("position", new BufferAttribute(corners, 3));
  geometry.setAttribute(
    "uv",
    new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)
  );

  geometry.setAttribute("light", buffer.position);
  geometry.setAttribute("lightInfo", buffer.info);

  const sprite = new Sprite(material);
  sprite.name = "window lights";
  sprite.geometry = geometry;
  sprite.matrixAutoUpdate = false;
  sprite.frustumCulled = false;
  sprite.renderOrder = 5;

  return sprite;
}

/** 1.25 MiB of instances. New tiles upload only their part of a chunk. */
const CHUNK_LIGHTS = 1 << 16;

interface LightChunk {
  sent: boolean;
  slots: RangePool;
  buffer: ReturnType<typeof attributes>;
  views: { sprite: Sprite; list: InstanceRuns; ranges: LightRange[] }[];
}

export interface LightRange {
  chunk: LightChunk;
  first: number;
  count: number;
}

/**
 * One sprite per chunk and camera on WebGPU. The sea's mirror sees tiles
 * beyond the frame, so it shares the light data but has its own draw list.
 */
export class PooledLights {
  retainedBytes = 0;
  readonly object = new Group();
  private readonly chunks: LightChunk[] = [];

  constructor(
    private readonly material: SpriteNodeMaterial,
    private readonly mirrored: boolean,
    private readonly maxTiles: number
  ) {
    this.object.matrixAutoUpdate = false;
  }

  private addChunk(capacity: number) {
    const buffer = attributes({
      position: new Float32Array(capacity * 3),
      info: new Uint16Array(capacity * 4),
    });

    const layers = this.mirrored ? [0, REFLECTION_LAYER] : [0];

    const views = layers.map((layer) => {
      const sprite = lightSprite(buffer, this.material);
      sprite.layers.set(layer);
      sprite.visible = false;
      this.object.add(sprite);
      const list = new InstanceRuns(this.maxTiles);
      list.attach(sprite.geometry);

      return { sprite, list, ranges: new Array<LightRange>() };
    });

    const chunk = {
      slots: new RangePool(capacity),
      buffer,
      views,
      sent: false,
    };

    this.retainedBytes +=
      buffer.position.array.byteLength + buffer.info.array.byteLength;

    for (const { list } of views)
      this.retainedBytes += list.attribute.array.byteLength;
    this.chunks.push(chunk);

    return chunk;
  }

  private allocate(count: number): LightRange {
    for (const chunk of this.chunks) {
      const first = chunk.slots.allocate(count);

      if (first !== null) return { chunk, first, count };
    }

    const chunk = this.addChunk(Math.max(count, CHUNK_LIGHTS));

    return { chunk, first: chunk.slots.allocate(count)!, count };
  }

  add(data: LightData) {
    const range = this.allocate(data.position.length / 3);
    const { buffer, sent } = range.chunk;

    const put = (
      attribute: InstancedBufferAttribute,
      values: Float32Array | Uint16Array
    ) => {
      const at = range.first * attribute.itemSize;
      attribute.array.set(values, at);

      // The first upload takes the whole chunk. Don't queue daylight edits.
      if (sent) sendRange(attribute, at, values.length);
    };

    put(buffer.position, data.position);
    put(buffer.info, data.info);

    return range;
  }

  remove({ chunk, first, count }: LightRange) {
    chunk.slots.release(first, count);
  }

  begin() {
    for (const { views } of this.chunks) {
      for (const { ranges } of views) ranges.length = 0;
    }
  }

  draw(range: LightRange, seen: boolean, reflected = true) {
    const { views } = range.chunk;

    if (seen) views[0].ranges.push(range);

    if (reflected) views[1]?.ranges.push(range);
  }

  end() {
    for (const chunk of this.chunks) {
      for (const { list, sprite, ranges } of chunk.views) {
        // Additive lights don't need depth order. Walk in buffer order
        // so adjacent tiles can share a command even after slot reuse.
        list.begin();
        ranges.sort((a, b) => a.first - b.first);

        for (const { first, count } of ranges) list.append(0, 6, first, count);
        sprite.visible = list.end() > 0;

        if (sprite.visible) chunk.sent = true;
      }
    }
  }

  measureStorage(storage: TileStorage) {
    for (const { slots, buffer, views } of this.chunks) {
      const bytes =
        buffer.position.array.byteLength + buffer.info.array.byteLength;

      storage.pool("lights", bytes, slots.used * (bytes / slots.capacity));

      for (const { list } of views)
        storage.auxiliary += list.attribute.array.byteLength;
    }
  }

  dispose() {
    for (const { views } of this.chunks) {
      for (const { sprite } of views) sprite.geometry.dispose();
    }

    this.chunks.length = 0;
    this.retainedBytes = 0;
    this.object.clear();
  }
}

export function createLightsMaterial({ rel }: TileFrame["encoding"]) {
  const position = attribute("light", "vec3");
  // Round after normalized vertex fetch so flags and seeds stay exact.
  const info = attribute("lightInfo", "vec4").mul(65535).round();
  const wall = info.y;
  const top = info.z.mul(rel.range / 65535).add(rel.min);
  const drawn = info.w;
  const { seed, windowless } = splitSeed(info.x);

  const material = new SpriteNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });

  // Haze dims them; its glow is the fog's to add, and additive light can't
  // be fogged toward a colour.
  material.fog = false;

  // What the building's windows would give out toward the camera: walls
  // seen side on average a perimeter times their height over pi, less as the
  // view steepens.
  const toCamera = cameraPosition.sub(position);
  const distance = toCamera.length();
  const level = normalize(toCamera).xz.length();
  const storeys = max(top.div(STOREY), 1);

  const share = windowShare(
    seed,
    float(STREET_BUSIER - 1)
      .div(storeys)
      .add(1)
  );

  const lamps = wall.div(max(top, 1)).mul(STOREY).mul(LAMP_GLOW);

  const glow = select(
    windowless.greaterThan(0.5),
    lamps,
    wall.div(wall.div(WALL_KNEE).add(1)).mul(WINDOW_GLOW).mul(share)
  )
    .mul(level)
    .div(Math.PI)
    // Which windows face the camera, and how many are lit, is luck.
    .mul(mix(0.4, 1.6, hash(seed.add(31337))))
    .mul(BRIGHTNESS)
    // A drawn building's windows give way to its lights as they shrink
    // under a pixel, by the material's measure (face on, bays across).
    .mul(
      mix(
        float(1),
        smoothstep(
          UNRESOLVED[0],
          UNRESOLVED[1],
          distance.mul(devicePixelAngle).div(BAY)
        ),
        drawn
      )
    );

  const colour = mix(WINDOW_LIGHT, WARM, windowless);

  const size = distance.mul(pixelAngle).mul(MIN_PIXELS);

  // What it adds to the picture at its middle.
  const peak = colour
    .mul(glow.div(size.mul(size).mul(PROFILE_AREA)))
    .mul(hazeTransmittance(cameraPosition, position))
    .mul(windowLights)
    .mul(WINDOW_BRIGHTNESS)
    .toVar();

  // Drawn out to where that's faded to nothing, and no further: most of a
  // far suburb's are so faint that they're done well inside their square, and
  // there are more pixels to their edges than their middles. One too faint
  // to show at all, or on a dark building, collapses to a point.
  const reach = !switchedOff("lighttrim")
    ? sqrt(log(max(peak.x.div(FAINTEST), 1)).div(FALLOFF)).min(1)
    : step(1e-4, glow);

  material.scaleNode = size.mul(reach);
  // A little toward the camera, clear of the roof and the ground.
  material.positionNode = position.add(normalize(toCamera).mul(size.mul(0.5)));

  // All but the profile is the same across a light: worked out at its
  // corners, not at each of its pixels.
  const r = varying(uv().sub(0.5).mul(2).mul(reach)).length();

  const profile = exp(r.mul(r).mul(-FALLOFF)).mul(
    float(1).sub(smoothstep(0.9, 1, r))
  );

  material.colorNode = varying(peak).mul(profile);

  return material;
}
