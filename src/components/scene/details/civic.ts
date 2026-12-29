import { DoubleSide, MeshStandardNodeMaterial } from "three/webgpu";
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
import { occlude, windowLights, windowsLit } from "../buildings/wall";
import { rendererNode } from "../rendererResources";
import { SKY_RANGE, vehicleSkyFor } from "../traffic/vehicleSky";

// Public buildings modelled by hand (scripts/cities/wellington/civic): their
// solid parts, inside and out, and the glass in front of what's inside.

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

/** What's solid: `tone` is its grey, and how brightly it's lit from within. */
export function civic() {
  const material = new MeshStandardNodeMaterial({
    roughness: 0.75,
    side: DoubleSide,
  });

  const tone = attribute<"vec2">("tone", "vec2");

  const open = mix(AFTER_HOURS, 1, smoothstep(0.07, 0.22, windowsLit));

  material.colorNode = vec3(tone.x);
  material.emissiveNode = vec3(tone.y.mul(mix(BY_DAY, open, windowLights)));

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
 * Glass: `pane` is a point's place among the panes, across and up, and how big
 * they are, m; `look` its grey, how much of what's behind it that hides by day
 * and by night, and how much of it is metal mesh (shapes.ts's Look).
 */
export function glazing() {
  const material = new MeshStandardNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    roughness: 0.35,
  });

  const pane = attribute<"vec4">("pane", "vec4");
  const look = attribute<"vec4">("look", "vec4");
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

  const seen = normalize(positionWorld.sub(cameraPosition));
  const outward = facing.mul(select(facing.dot(seen).greaterThan(0), -1, 1));
  const mirrored = reflect(seen, outward);

  const sky = rendererNode(
    (renderer) =>
      cubeTexture(vehicleSkyFor(renderer).texture, mirrored, float(1)).r
  );

  const edgeOn = float(1).sub(outward.dot(seen).abs().saturate()).pow(4);

  const shine = mix(
    mix(SHINE.glass[0], SHINE.mesh[0], mesh),
    mix(SHINE.glass[1], SHINE.mesh[1], mesh),
    edgeOn
  ).mul(mix(1, chance.x.mul(0.3).add(0.85), mesh));

  // Blended over what's behind it, which dims what it reflects too: undone.
  const hides = max(mix(look.y, look.z, windowLights), edgeOn.mul(0.8), 0.05);
  const opacity = mix(hides, 1, frame);

  material.colorNode = vec3(
    mix(
      look.x.mul(mix(1, chance.y.mul(0.3).add(0.85), mesh)),
      FRAME_GREY,
      frame
    )
  );
  material.opacityNode = opacity;
  material.emissiveNode = vec3(
    sky.mul(SKY_RANGE).mul(shine).mul(float(1).sub(frame)).div(opacity)
  );
  material.forceSinglePass = true;

  return material;
}
