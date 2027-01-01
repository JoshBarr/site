import {
  type BufferAttribute,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  MeshStandardNodeMaterial,
  SRGBColorSpace,
  Texture,
} from "three/webgpu";
import {
  attribute,
  cameraPosition,
  float,
  luminance,
  max,
  modelWorldMatrix,
  normalGeometry,
  positionGeometry,
  smoothstep,
  texture,
  transformNormalToView,
  varying,
  vec3,
  vec4,
} from "three/tsl";
import { NEAR_SHADOW_LAYER } from "../environment";
import {
  devicePixelAngle,
  obstructionLights,
  pixelAngle,
  rotateY,
} from "../landmarks/common";
import { track } from "../loading";
import { blank, drawOnce, standIn } from "../pipelines";
import type { Finish } from "./types";

/** Members are drawn at least this many pixels thick. */
const MIN_PIXELS = 1;

/**
 * Steelwork: members fattened to stay at least MIN_PIXELS thick far off,
 * as craneGeometry's `spread` and `thickness` attributes allow. One graph
 * for every crane: three builds a shader for each it's given.
 */
function fattened() {
  const spread = attribute("spread", "vec3");
  const thickness = attribute("thickness", "float");
  const world = modelWorldMatrix.mul(vec4(positionGeometry, 1)).xyz;
  const pixel = cameraPosition.distance(world).mul(pixelAngle);
  const widen = max(float(1), pixel.mul(MIN_PIXELS).div(thickness));

  return positionGeometry.add(spread.mul(widen.sub(1)));
}

/** The widest half of a line there is, m, as its corners tell it, and the
 * metres to a pixel where lines have faded out: both as they're baked
 * (scripts/cities/wellington/suburbs). */
const WIDEST = 0.5;
export const LINES_END = 0.3;

/**
 * Painted lines, no thinner than a pixel: one that would be is widened to it
 * and thinned out instead, or it breaks into dots. A pixel's longer on the
 * ground along the way it's looked at, so a line across that is widened more.
 */
function createLineMaterial() {
  const material = new MeshStandardNodeMaterial({
    roughness: 0.94,
    alphaToCoverage: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });

  const paint = attribute<"vec3">("color", "vec3");
  const out = paint.yz.mul(2).sub(1).mul(WIDEST);
  const half = max(out.length(), 1e-3);
  const way = out.div(half);

  const world = modelWorldMatrix.mul(vec4(positionGeometry, 1)).xyz;
  const sight = world.sub(cameraPosition);
  const far = sight.length();
  const pixel = far.mul(devicePixelAngle);
  const flat = sight.xz.div(max(sight.xz.length(), 1e-3));
  const steep = max(sight.y.abs().div(far), 0.15);
  const along = way.dot(flat);

  const needed = pixel
    .mul(0.5)
    .mul(
      along.mul(along).mul(steep.mul(steep).reciprocal().sub(1)).add(1).sqrt()
    );

  const wide = max(half, needed);
  const over = way.mul(wide.sub(half));
  material.positionNode = positionGeometry.add(vec3(over.x, 0, over.y));
  material.colorNode = vec3(paint.x);

  const fade = smoothstep(LINES_END, LINES_END * 0.6, far.mul(pixelAngle));

  material.opacityNode = varying(half.div(wide).mul(fade));

  return material;
}

/** The equipment's material: each part's colour as its grey, like the scene. */
function createEquipmentMaterial() {
  const material = new MeshStandardNodeMaterial({
    roughness: 0.75,
    metalness: 0,
    // Sail, hull and gallery rail are single sheets, seen from both sides.
    side: DoubleSide,
  });

  material.colorNode = vec3(luminance(attribute<"vec3">("tint", "vec3")));

  return material;
}

/** A picture for the ground, empty until something's drawn with it. */
function groundMap(anisotropy: number) {
  const map = new Texture();
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = anisotropy;

  return map;
}

/** What a finish has of its own: the rest is the detail's. */
function keyOf(finish: Finish) {
  switch (finish.type) {
    case "steel":
      return finish.type + finish.colour;
    case "paint":
      return [finish.type, finish.roughness, !!finish.doubleSided].join();
    case "laid":
      return finish.type + !!finish.line;
    case "decal":
    case "paving":
      return finish.type + finish.map;
    default:
      return finish.type;
  }
}

const instances = (size: number) =>
  new InstancedBufferAttribute(new Float32Array(size), size);

const surface = () => ({ position: blank(3), normal: blank(3) });

/**
 * One of each shader the prepared details have, and its attributes. The
 * container yard isn't here: three builds an instanced Mesh its own.
 */
const SHADERS: [Finish, () => Record<string, BufferAttribute>][] = [
  [
    { type: "boxes" },
    () => ({ ...surface(), uv: blank(2), lamp: instances(1) }),
  ],
  [
    { type: "steel", colour: "#d4d6d4" },
    () => ({ ...surface(), spread: blank(3), thickness: blank(1) }),
  ],
  [
    { type: "paint", roughness: 0.95, doubleSided: true },
    () => ({ ...surface(), color: blank(3), glow: blank(3) }),
  ],
  [{ type: "tint" }, () => ({ ...surface(), tint: blank(3) })],
  [
    { type: "decal", map: "rubber.png" },
    () => ({ ...surface(), uv: blank(2) }),
  ],
  [
    { type: "paving", map: "garden.png" },
    () => ({ ...surface(), uv: blank(2) }),
  ],
  [{ type: "laid" }, () => ({ ...surface(), color: blank(3) })],
  [{ type: "laid", line: true }, () => ({ ...surface(), color: blank(3) })],
];

/** Lies on the ground. */
export const castsNothing = ({ type }: Finish) =>
  type === "decal" || type === "paving" || type === "laid";

/**
 * The details' materials, one for each finish, kept while the layer's there.
 * Pages of details come and go as the camera moves. A material that goes
 * with its page takes its shader along, and the next to come had to be built
 * again: 4 to 8 ms each on the M1 and up to five in a row, every time the
 * waterfront came back into range.
 */
export class Finishes {
  private readonly made = new Map<string, MeshStandardNodeMaterial>();
  /** Pictures still to be fetched, and where from. */
  private readonly maps = new Map<Texture, string>();
  private readonly steel = fattened();

  /** For the scene: has each shader built behind the loading screen. */
  readonly standIns = new Group();

  constructor(private readonly root: string) {
    for (const [finish, attributes] of SHADERS) {
      const material = this.material(finish);

      const make = () => {
        const mesh = standIn(material, attributes(), finish.type === "boxes");

        if (mesh instanceof InstancedMesh) mesh.instanceColor = instances(3);
        this.standIns.add(mesh);

        return mesh;
      };

      make();

      if (castsNothing(finish)) continue;
      const caster = drawOnce(make());
      caster.castShadow = true;
      caster.layers.set(NEAR_SHADOW_LAYER);
    }
  }

  private material(finish: Finish) {
    const key = keyOf(finish);
    let material = this.made.get(key);

    if (!material) this.made.set(key, (material = this.make(finish)));

    return material;
  }

  /** The material for a detail that's to be drawn. */
  for(finish: Finish) {
    const material = this.material(finish);

    if ("map" in finish) {
      for (const [map, url] of this.maps) {
        if (url === finish.map) this.fill(map, url);
      }
    }

    return material;
  }

  /** Fetches a map the first time something's drawn with it, for good. */
  private fill(map: Texture, url: string) {
    const image = new Image();
    image.src = this.root + "/" + url;
    this.maps.delete(map);

    // Decoded off the main thread, which three's first upload would block.
    track(image.decode()).then(
      () => {
        map.image = image;
        map.needsUpdate = true;
      },
      (error) => console.error("[details]", error)
    );
  }

  dispose() {
    for (const child of this.standIns.children) {
      if (child instanceof InstancedMesh) child.dispose();
    }

    for (const material of this.made.values()) material.dispose();
  }

  private make(finish: Finish) {
    switch (finish.type) {
      case "steel": {
        const material = new MeshStandardNodeMaterial({
          color: finish.colour,
          roughness: 0.6,
          metalness: 0,
        });

        material.positionNode = this.steel;
        // The shadow pass sees the crane from the sun: true size.
        material.castShadowPositionNode = positionGeometry;

        return material;
      }

      case "tint":
        return createEquipmentMaterial();
      case "paint": {
        const material = new MeshStandardNodeMaterial({
          vertexColors: true,
          roughness: finish.roughness,
        });

        if (finish.doubleSided) material.side = DoubleSide;

        return material;
      }

      // Over the terrain, and the lines over that.
      case "laid":
        if (finish.line) return createLineMaterial();

        return new MeshStandardNodeMaterial({
          vertexColors: true,
          roughness: 0.94,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -2,
        });

      case "boxes": {
        const material = new MeshStandardNodeMaterial({ roughness: 0.86 });
        material.emissiveNode = attribute<"float">("lamp", "float").mul(
          obstructionLights
        );

        return material;
      }

      case "cargo": {
        const p = attribute("place", "vec4");
        const b = attribute("box", "vec4");
        const material = new MeshStandardNodeMaterial({ roughness: 0.7 });
        material.positionNode = rotateY(
          positionGeometry.mul(vec3(b.x, b.y, b.w)),
          p.w
        ).add(p.xyz);
        material.normalNode = transformNormalToView(
          rotateY(normalGeometry, p.w)
        );
        material.colorNode = vec3(b.z);

        return material;
      }

      case "paving": {
        const map = groundMap(4);
        this.maps.set(map, finish.map);

        const material = new MeshStandardNodeMaterial({
          map,
          alphaTest: 0.45,
          roughness: 0.94,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -2,
        });

        material.addEventListener("dispose", () => map.dispose());

        return material;
      }

      case "decal": {
        const map = groundMap(8);
        this.maps.set(map, finish.map);

        const material = new MeshStandardNodeMaterial({
          roughness: 0.9,
          metalness: 0,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -4,
        });

        const paint = texture(map);
        material.colorNode = vec3(luminance(paint.rgb));
        material.opacityNode = paint.a;
        material.alphaTest = 0.5;

        material.addEventListener("dispose", () => map.dispose());

        return material;
      }
    }
  }
}
