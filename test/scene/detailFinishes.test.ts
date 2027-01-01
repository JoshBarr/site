// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { afterEach, expect, it, vi } from "vitest";
import {
  type BufferGeometry,
  InstancedMesh,
  Mesh,
  MeshStandardNodeMaterial,
} from "three/webgpu";
import { readPack } from "../../src/components/scene/assets/modelPack";
import { Finishes } from "../../src/components/scene/details/finish";
import type {
  Detail,
  DetailManifest,
} from "../../src/components/scene/details/types";
import { NEAR_SHADOW_LAYER } from "../../src/components/scene/environment";
import { decodeRoadAttribute } from "../../src/components/scene/traffic/roadPack";

const ROOT = "public/scenery/details/";

const manifest: DetailManifest = JSON.parse(
  readFileSync(ROOT + "manifest.json", "utf8")
);

const load = (file: string) =>
  readPack<Detail[]>(
    new Uint8Array(brotliDecompressSync(readFileSync(ROOT + file))).buffer,
    decodeRoadAttribute
  );

await MeshoptDecoder.ready;

const details = manifest.pages.flatMap(({ key }) => {
  const models = load(key + ".bin");

  return models.metadata.map((detail) => ({
    detail,
    shape: models.geometry(detail.id),
  }));
});

/** The stand-ins, and what each is drawn with. */
const standIns = ({ standIns: { children } }: Finishes) =>
  children.map((mesh) => {
    if (
      !(mesh instanceof Mesh) ||
      !(mesh.material instanceof MeshStandardNodeMaterial)
    )
      throw Error("Unexpected stand-in");

    return { mesh, material: mesh.material };
  });

/** What three tells one shader from another by, for the details. */
function shader(
  geometry: BufferGeometry,
  { side, alphaTest, map, vertexColors, ...rest }: MeshStandardNodeMaterial
) {
  const attributes = Object.entries(geometry.attributes)
    // An InstancedMesh has these for itself.
    .filter(([name]) => name !== "matrix" && name !== "paint")
    .map(([name, attribute]) => {
      const { array, itemSize, normalized } = attribute;
      const instanced = "isInstancedBufferAttribute" in attribute;

      return [name, array.constructor.name, itemSize, normalized, instanced];
    });

  return JSON.stringify([
    side,
    alphaTest > 0,
    !!map,
    vertexColors,
    Object.keys(rest).length,
    attributes.sort(([a], [b]) => (String(a) < String(b) ? -1 : 1)),
  ]);
}

afterEach(() => vi.restoreAllMocks());

it("keeps one material for a finish, however often its page comes and goes", () => {
  const finishes = new Finishes("/details");
  const { decode } = Image.prototype;
  const decoded = vi.fn(() => Promise.resolve());
  Image.prototype.decode = decoded;

  try {
    const [first, again] = [0, 1].map(() =>
      details.map(({ detail }) => finishes.for(detail.finish))
    );

    expect(again).toEqual(first);
    first.forEach((each, i) => expect(again[i]).toBe(each));

    // Each picture's fetched the once, and not before it's wanted.
    const pictures = new Set(
      details.flatMap(({ detail: { finish } }) =>
        "map" in finish ? [finish.map] : []
      )
    );

    expect(pictures.size).toBeGreaterThan(1);
    expect(decoded).toHaveBeenCalledTimes(pictures.size);
  } finally {
    Image.prototype.decode = decode;
    finishes.dispose();
  }
});

it("gives every crane the same shader, whatever its colour", () => {
  const finishes = new Finishes("/details");
  const crane = (colour: string) => finishes.for({ type: "steel", colour });
  const [grey, pale] = [crane("#3c3f41"), crane("#c6c9c8")];
  expect(pale).not.toBe(grey);
  expect(pale.customProgramCacheKey()).toBe(grey.customProgramCacheKey());
  finishes.dispose();
});

it("has a stand-in for each shader the published details have", () => {
  const finishes = new Finishes("/details");
  const all = standIns(finishes);
  const seen = all.filter(({ mesh }) => mesh.layers.isEnabled(0));

  const casting = all.filter(({ mesh }) =>
    mesh.layers.isEnabled(NEAR_SHADOW_LAYER)
  );

  const [built, cast] = [seen, casting].map(
    (some) =>
      new Set(
        some.map(
          ({ mesh, material }) =>
            (mesh instanceof InstancedMesh) +
            shader(mesh.geometry, material) +
            material.customProgramCacheKey()
        )
      )
  );

  let checked = 0;

  for (const { detail, shape } of details) {
    // three builds the container yard its own.
    if (detail.finish.type === "cargo") continue;
    const own = finishes.for(detail.finish);

    const wanted =
      (detail.finish.type === "boxes") +
      shader(shape, own) +
      own.customProgramCacheKey();

    expect(built, detail.id).toContain(wanted);

    // What lies flat has no shadow.
    if (!["decal", "paving", "laid"].includes(detail.finish.type))
      expect(cast, detail.id).toContain(wanted);
    checked++;
  }

  expect(checked).toBeGreaterThan(15);
  // Hidden until the sweep looks, but for those drawn into the map the once.
  expect(seen.some(({ mesh }) => mesh.visible)).toBe(false);
  expect(casting.every(({ mesh }) => mesh.visible && mesh.castShadow)).toBe(
    true
  );
  finishes.dispose();
});

it("lets go of the pictures with the layer", () => {
  const finishes = new Finishes("/details");

  const map = standIns(finishes).find(({ material }) => material.map)!.material
    .map!;

  const gone = vi.fn();
  map.addEventListener("dispose", gone);
  finishes.dispose();
  expect(gone).toHaveBeenCalledOnce();
});
