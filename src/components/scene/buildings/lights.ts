import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Group,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Sprite,
  SpriteNodeMaterial,
} from "three/webgpu";
import {
  attribute,
  cameraPosition,
  exp,
  float,
  hash,
  max,
  mix,
  normalize,
  select,
  smoothstep,
  step,
  uv,
  varying,
  vec3,
} from "three/tsl";
import { REFLECTION_LAYER } from "../environment";
import { hazeTransmittance } from "../haze";
import { devicePixelAngle, pixelAngle } from "../landmarks/common";
import { InstanceRuns, RangePool } from "../multiDraw";
import { switchedOff } from "../stats";
import { VERTICAL_SCALE } from "../terrain/scale";
import {
  BAY,
  COOL,
  COOL_SHARE,
  LAMP_GLOW,
  STOREY,
  STREET_BUSIER,
  UNRESOLVED,
  WARM,
  WINDOW_BRIGHTNESS,
  WINDOW_GLOW,
  splitSeed,
  windowLights,
  windowShare,
} from "./material";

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
 * Of what the windows would give out: a speck reads brighter than the same
 * light spread over a wall of windows, so they're held under to match.
 */
const BRIGHTNESS = 0.35;

/**
 * Wall a light stands for, m², eases off toward this: a tower's share in
 * one speck would flare far over the houses around it.
 */
const WALL_KNEE = 600;

/** Floats per light: x, ground, z, height, seed, wall, top, drawn. */
const STRIDE = 8;

/** A tile's lights, from their decoded floats. */
export function createLights(data: Float32Array, material: SpriteNodeMaterial) {
  return lightSprite(new InstancedInterleavedBuffer(data, STRIDE), material);
}

function lightSprite(
  buffer: InstancedInterleavedBuffer,
  material: SpriteNodeMaterial
) {
  // Each sprite owns its quad so it can be disposed independently.
  const geometry = new BufferGeometry();
  geometry.setIndex([0, 1, 2, 0, 2, 3]);

  const corners = new Float32Array([
    -0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0,
  ]);

  geometry.setAttribute("position", new BufferAttribute(corners, 3));
  geometry.setAttribute(
    "uv",
    new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)
  );

  geometry.setAttribute("light", new InterleavedBufferAttribute(buffer, 4, 0));
  geometry.setAttribute(
    "lightInfo",
    new InterleavedBufferAttribute(buffer, 4, 4)
  );

  const sprite = new Sprite(material);
  sprite.name = "window lights";
  sprite.geometry = geometry;
  sprite.count = buffer.count;
  sprite.matrixAutoUpdate = false;
  sprite.frustumCulled = false;
  sprite.renderOrder = 5;

  return sprite;
}

/** Two MiB of instances. New tiles upload only their part of a chunk. */
const CHUNK_LIGHTS = 1 << 16;

interface LightChunk {
  sent: boolean;
  slots: RangePool;
  buffer: InstancedInterleavedBuffer;
  views: { sprite: Sprite; list: InstanceRuns }[];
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
    const buffer = new InstancedInterleavedBuffer(
      new Float32Array(capacity * STRIDE),
      STRIDE
    );

    const layers = this.mirrored ? [0, REFLECTION_LAYER] : [0];

    const views = layers.map((layer) => {
      const sprite = lightSprite(buffer, this.material);
      sprite.layers.set(layer);
      sprite.visible = false;
      this.object.add(sprite);
      const list = new InstanceRuns(this.maxTiles);
      list.attach(sprite.geometry);

      return { sprite, list };
    });

    const chunk = {
      slots: new RangePool(capacity),
      buffer,
      views,
      sent: false,
    };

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

  add(data: Float32Array) {
    const range = this.allocate(data.length / STRIDE);
    const { buffer } = range.chunk;
    const at = range.first * STRIDE;
    buffer.array.set(data, at);

    // Until the first night the GPU has no copy. The first upload takes
    // the whole chunk, so don't queue hundreds of daylight updates.
    if (range.chunk.sent) {
      buffer.addUpdateRange(at, data.length);
      buffer.needsUpdate = true;
    }

    return range;
  }

  remove({ chunk, first, count }: LightRange) {
    chunk.slots.release(first, count);
  }

  begin() {
    for (const { views } of this.chunks) {
      for (const { list } of views) list.begin();
    }
  }

  draw({ chunk: { views }, first, count }: LightRange, seen: boolean) {
    if (seen) views[0].list.append(0, 6, first, count);
    views[1]?.list.append(0, 6, first, count);
  }

  end() {
    for (const chunk of this.chunks) {
      for (const { list, sprite } of chunk.views) {
        sprite.visible = list.end() > 0;

        if (sprite.visible) chunk.sent = true;
      }
    }
  }

  dispose() {
    for (const { views } of this.chunks) {
      for (const { sprite } of views) sprite.geometry.dispose();
    }

    this.chunks.length = 0;
    this.object.clear();
  }
}

export function createLightsMaterial() {
  const light = attribute("light", "vec4");
  const info = attribute("lightInfo", "vec4");
  const [wall, top, drawn] = [info.y, info.z, info.w];
  const { seed, windowless } = splitSeed(info.x);

  const material = new SpriteNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });

  // Haze dims them; its glow is the fog's to add, and additive light can't
  // be fogged toward a colour.
  material.fog = false;

  const position = vec3(
    light.x,
    light.y.mul(VERTICAL_SCALE).add(light.w),
    light.z
  );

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

  const colour = mix(WARM, COOL, step(1 - COOL_SHARE, hash(seed.add(271))));

  const size = distance.mul(pixelAngle).mul(MIN_PIXELS);
  // Dark buildings collapse to nothing rather than drawing black.
  material.scaleNode = size.mul(step(1e-4, glow));
  // A little toward the camera, clear of the roof and the ground.
  material.positionNode = position.add(normalize(toCamera).mul(size.mul(0.5)));

  const r = uv().sub(0.5).length().mul(2);

  const profile = exp(r.mul(r).mul(-FALLOFF)).mul(
    float(1).sub(smoothstep(0.9, 1, r))
  );

  // All but the profile is the same across a light: worked out at its
  // corners, not at each of its pixels (?off=lightvaryings).
  const perLight = (node) =>
    switchedOff("lightvaryings") ? node : varying(node);

  material.colorNode = perLight(
    colour
      .mul(glow.div(size.mul(size).mul(PROFILE_AREA)))
      .mul(hazeTransmittance(cameraPosition, position))
  )
    .mul(profile)
    .mul(windowLights)
    .mul(WINDOW_BRIGHTNESS);

  return material;
}
