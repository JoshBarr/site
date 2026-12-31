import {
  BufferAttribute,
  DoubleSide,
  Group,
  MeshStandardNodeMaterial,
} from "three/webgpu";
import {
  abs,
  attribute,
  cameraPosition,
  clamp,
  cubeTexture,
  float,
  floor,
  fract,
  fwidth,
  hash,
  max,
  min,
  mix,
  normalWorldGeometry,
  normalize,
  positionWorld,
  reflect,
  select,
  smoothstep,
  vec2,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";
import { NEAR_SHADOW_LAYER, skylightAt } from "../environment";
import { pixelAngle } from "../landmarks/common";
import { blank, drawOnce, standIn } from "../pipelines";
import { rendererNode } from "../rendererResources";
import { SKY_RANGE, vehicleSkyFor } from "../traffic/vehicleSky";
import { occlude, windowLights, windowsLit } from "./wall";

// Buildings modelled by hand (scripts/cities/wellington/civic): their solid
// parts, inside and out, and their glass. From close to it's clear, with what's
// inside modelled behind it. Past that it's solid, and looks as if the rooms
// were still there: each corner of a pane has what's behind it on average
// (scripts/models/panes.ts). In between, one's faded into the other.

/** Of their lights, what's seen of them by day, through the glass. */
const BY_DAY = 0.18;

/** And at night once everyone's gone home. */
const AFTER_HOURS = 0.3;

/** Half the width of a frame between panes, m, and its grey. */
const FRAME = 0.032;
const FRAME_GREY = 0.03;

/** The share of the sky a pane reflects, square on and edge on. */
const SHINE = { glass: [0.26, 0.85], mesh: [0.56, 0.9] } as const;

/** How far mesh panes lean out of line with each other, as a slope. */
const LEAN = 0.035;

/**
 * How bright a white room is by day, for the sky's light on its window: what
 * the rooms themselves come out as.
 */
const ROOM = 0.2;

/** What a pane's `open` is a share of, m a pixel (scripts/models/panes.ts). */
const OPEN_RANGE = 0.5;

/** And how much nearer than that it's all clear, of it. */
const CLEAR = 0.5;

/** How much of what's lit from within shows, by the time of day. */
const glowing = () =>
  mix(
    BY_DAY,
    mix(AFTER_HOURS, 1, smoothstep(0.07, 0.22, windowsLit)),
    windowLights
  );

/** What's solid: `tone` is its grey, and how brightly it's lit from within. */
export function solidParts() {
  const material = new MeshStandardNodeMaterial({
    roughness: 0.75,
    side: DoubleSide,
  });

  const tone = attribute<"vec2">("tone", "vec2");
  material.colorNode = vec3(tone.x);
  material.emissiveNode = vec3(tone.y.mul(glowing()));

  return occlude(material);
}

/**
 * How much of a pixel is frame, by how far through its pane it is (`at`, a
 * frame at each whole number) and how wide panes are, m. Finer than a pixel
 * it's the pixel's share, and finer than panes are, theirs.
 */
function framed(at: Node<"float">, wide: Node<"float">) {
  const off = abs(fract(at.add(0.5)).sub(0.5)).mul(wide);
  const pixel = fwidth(at).mul(wide).max(1e-4);

  const line = clamp(
    pixel.mul(0.5).add(FRAME).sub(off),
    0,
    min(pixel, FRAME * 2)
  ).div(pixel);

  const all = float(FRAME * 2).div(wide.max(0.1));

  return mix(line, all, smoothstep(0.3, 0.7, pixel.div(wide.max(0.1))));
}

/**
 * Panes: `pane` is a point's place among them, across and up, and how big they
 * are, m. `look` is their grey (its square root, as in `behind`), how much of
 * what's behind them that hides by day and by night, and how much of them is
 * metal mesh (shapes.ts's Look). `behind` is the grey and the glow of what's
 * inside, how far off they're solid from, and how much of them has something
 * in front that's been left out. `solid`, they're that far off.
 */
export function panes(solid: boolean) {
  const material = new MeshStandardNodeMaterial({
    transparent: !solid,
    depthWrite: solid,
    side: DoubleSide,
    roughness: 0.35,
  });

  const pane = attribute<"vec4">("pane", "vec4");
  const look = attribute<"vec4">("look", "vec4");
  const behind = attribute<"vec4">("behind", "vec4");
  const mesh = look.w;

  const frame = max(
    framed(pane.x, pane.z),
    select(pane.w.greaterThan(0), framed(pane.y, pane.w), 0)
  );

  const place = floor(pane.x).mul(57).add(floor(pane.y)).add(1000);
  const chance = vec2(hash(place), hash(place.add(4099)));

  // Each sheet of mesh was laid its own way, and shines its own way.
  const flat = normalWorldGeometry;
  const lean = chance.sub(0.5).mul(mesh).mul(LEAN);

  const facing = normalize(
    flat.add(vec3(flat.z.mul(lean.x), lean.y, flat.x.negate().mul(lean.x)))
  );

  const seen = positionWorld.sub(cameraPosition);
  const way = normalize(seen);
  const outward = facing.mul(select(facing.dot(way).greaterThan(0), -1, 1));
  const mirrored = reflect(way, outward);

  const sky = rendererNode(
    (renderer) =>
      cubeTexture(vehicleSkyFor(renderer).texture, mirrored, float(1)).r
  );

  const edgeOn = float(1).sub(outward.dot(way).abs().saturate()).pow(4);

  const shine = mix(
    mix(SHINE.glass[0], SHINE.mesh[0], mesh),
    mix(SHINE.glass[1], SHINE.mesh[1], mesh),
    edgeOn
  )
    .mul(mix(1, chance.x.mul(0.3).add(0.85), mesh))
    .mul(float(1).sub(behind.w));

  const hides = max(mix(look.y, look.z, windowLights), edgeOn.mul(0.8), 0.05);
  const glass = mix(hides, 1, frame);

  const grey = mix(
    look.x.mul(look.x).mul(mix(1, chance.y.mul(0.3).add(0.85), mesh)),
    FRAME_GREY,
    frame
  );

  // Emitted, as the sun that's on the glass isn't on what's inside.
  const inside = behind.x
    .mul(behind.x)
    .mul(skylightAt(flat).mul(ROOM))
    .add(behind.y.mul(behind.y).mul(glowing()));

  const open = behind.z.mul(OPEN_RANGE);

  const faded = solid
    ? float(1)
    : smoothstep(open.mul(CLEAR), open, seen.length().mul(pixelAngle));

  const opacity = solid ? float(1) : mix(glass, 1, faded);

  // Blended over what's behind it, which dims these too: undone.
  material.colorNode = vec3(grey.mul(glass).div(opacity));
  material.emissiveNode = vec3(
    sky
      .mul(SKY_RANGE)
      .mul(shine)
      .mul(float(1).sub(frame))
      .add(inside.mul(float(1).sub(glass)).mul(faded))
      .div(opacity)
  );

  if (!solid) {
    material.opacityNode = opacity;
    material.forceSinglePass = true;
  }

  return material;
}

/** What a corner has in each, for the buffers they're kept in. */
export const SOLID_LAYOUT = {
  position: new BufferAttribute(new Float32Array(0), 3),
  normal: new BufferAttribute(new Int8Array(0), 4, true),
  tone: new BufferAttribute(new Uint16Array(0), 2, true),
};

export const PANE_LAYOUT = {
  position: new BufferAttribute(new Float32Array(0), 3),
  normal: new BufferAttribute(new Int8Array(0), 4, true),
  pane: new BufferAttribute(new Float32Array(0), 4),
  look: new BufferAttribute(new Uint8Array(0), 4, true),
  behind: new BufferAttribute(new Uint8Array(0), 4, true),
};

export type ModelMaterials = Record<
  "solid" | "panes" | "glass",
  MeshStandardNodeMaterial
>;

/** For the scene: has each shader built behind the loading screen. */
export function modelStandIns({ solid, panes, glass }: ModelMaterials) {
  const group = new Group();

  for (const [material, layout, casts] of [
    [solid, SOLID_LAYOUT, true],
    [panes, PANE_LAYOUT, true],
    [glass, PANE_LAYOUT, false],
  ] as const) {
    const make = () => {
      const mesh = standIn(
        material,
        Object.fromEntries(
          Object.entries(layout).map(([name, like]) => {
            // SAFETY: a BufferAttribute's array is always a typed one.
            const Numbers = like.array.constructor as new (
              size: number
            ) => typeof like.array;

            return [
              name,
              name === "position"
                ? blank(3)
                : new BufferAttribute(
                    new Numbers(3 * like.itemSize),
                    like.itemSize,
                    like.normalized
                  ),
            ];
          })
        )
      );

      group.add(mesh);

      return mesh;
    };

    make();

    if (!casts) continue;
    const caster = drawOnce(make());
    caster.castShadow = true;
    caster.layers.set(NEAR_SHADOW_LAYER);
  }

  return group;
}
