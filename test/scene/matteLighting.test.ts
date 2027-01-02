import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import {
  DataUtils,
  MeshStandardNodeMaterial,
  type NodeBuilder,
  Texture,
} from "three/webgpu";
import { bool, float, vec3 } from "three/tsl";
import { expect, it, vi } from "vitest";
import {
  fitFor,
  isMatte,
  lightMattePlainly,
  lightPlainly,
  lightWithSheen,
  PLAIN_KEPT,
  SMOOTHEST,
} from "../../src/components/scene/lighting/matte";

// three's own table, 16 roughnesses by 16 angles, two halves each. It's not
// exported, so it's read out of the source: a new three that changes it
// should fail here and have the fits made again.
const source = readFileSync(
  createRequire(import.meta.url).resolve(
    "three/src/nodes/functions/BSDF/DFGLUT.js"
  ),
  "utf8"
);

const table = [...source.matchAll(/0x([0-9a-f]{4})/g)].map(([, hex]) =>
  DataUtils.fromHalfFloat(parseInt(hex, 16))
);

/** What three makes of its table at a texel: PhysicalLightingModel.js. */
function own(row: number, column: number) {
  const at = (column * 16 + row) * 2;
  const [x, y] = [table[at], table[at + 1]];
  const once = 0.04 * x + y;
  const lost = 1 - x - y;
  const average = 0.04 + 0.96 * 0.047619;

  return {
    reflected: once + ((once * average) / (1 - lost * average)) * lost,
    raised: 1 + 0.04 * (1 / (x + y) - 1),
  };
}

const polynomial = (c: number[], x: number) =>
  c.reduceRight((sum, each) => sum * x + each, 0);

it("fits three's table closely enough not to show", () => {
  expect(table).toHaveLength(512);

  for (let row = 8; row < 16; row++) {
    const roughness = (row + 0.5) / 16;
    expect(roughness).toBeGreaterThanOrEqual(SMOOTHEST);
    const fit = fitFor(roughness);

    for (let column = 0; column < 16; column++) {
      const turned = 1 - (column + 0.5) / 16;
      const { reflected, raised } = own(row, column);

      // Taken from one, and that's a surface's brightness: half a percent.
      expect(
        Math.abs(polynomial(fit.reflected, turned) - reflected)
      ).toBeLessThan(0.0055);
      expect(Math.abs(polynomial(fit.raised, turned) - raised)).toBeLessThan(
        0.002
      );
    }
  }
});

it("leaves metal, and whatever reflects a map, to three", () => {
  expect(isMatte(new MeshStandardNodeMaterial(), false)).toBe(true);
  expect(isMatte(new MeshStandardNodeMaterial(), true)).toBe(false);

  const metal = new MeshStandardNodeMaterial({ metalness: 0.1 });
  expect(isMatte(metal, false)).toBe(false);

  const painted = new MeshStandardNodeMaterial();
  painted.metalnessNode = float(0.5);
  expect(isMatte(painted, false)).toBe(false);

  const chrome = new MeshStandardNodeMaterial({ envMap: new Texture() });
  expect(isMatte(chrome, false)).toBe(false);
});

// three r188 added this, and the satellites' metal came out up to twice as
// bright as it was set by eye.
it.each([0, 0.75])(
  "keeps a surface of metalness %d from mirroring the ambient light",
  (metalness) => {
    const { prototype } = MeshStandardNodeMaterial;
    const own = prototype.setupLightingModel;

    try {
      lightMattePlainly();

      // SAFETY: all it's asked for is whether the scene has an environment.
      const builder = { environmentNode: null } as any;
      const material = new MeshStandardNodeMaterial({ metalness });

      // SAFETY: three passes the builder, which its types leave out.
      const setUp = material.setupLightingModel as (
        builder: NodeBuilder
      ) => ReturnType<typeof own>;

      const radianceAt = vi.fn(() => vec3(1));
      setUp.call(material, builder).indirectRadiance(radianceAt, builder);
      expect(radianceAt).not.toHaveBeenCalled();
    } finally {
      prototype.setupLightingModel = own;
    }
  }
);

// A wet road's most of the sky's light thrown back uncoloured. Everything
// else was toned without it.
it.each([
  [undefined, 0],
  [true, 1],
])("mirrors the sky only where a material asks: %s", (mirrorsSky, times) => {
  const { prototype } = MeshStandardNodeMaterial;
  const own = prototype.setupLightingModel;

  try {
    lightMattePlainly();
    const diffuse = vi.fn();
    const specular = vi.fn();

    // SAFETY: what the model reads of a builder, and no more.
    const builder = {
      environmentNode: null,
      context: {
        irradiance: vec3(1),
        ambientOcclusion: float(1),
        reflectedLight: {
          indirectDiffuse: { addAssign: diffuse },
          indirectSpecular: { addAssign: specular },
        },
        mirrorsSky,
      },
    } as any;

    const material = new MeshStandardNodeMaterial();

    // SAFETY: three passes the builder, which its types leave out; and
    // `reflected` is private, set up when the shader's body starts.
    const setUp = material.setupLightingModel as (builder: NodeBuilder) => any;
    const model = setUp.call(material, builder);
    model.reflected = float(0.1);
    model.indirect(builder);
    expect(diffuse).toHaveBeenCalledOnce();
    expect(specular).toHaveBeenCalledTimes(times);
  } finally {
    prototype.setupLightingModel = own;
  }
});

it("lights what's plainly lit as brightly as the rest, on average", () => {
  const material = new MeshStandardNodeMaterial({ roughness: 0.9 });
  lightPlainly(material);
  const added = vi.fn();

  // SAFETY: what the model reads of a builder, and no more.
  const builder = {
    context: {
      irradiance: vec3(1),
      ambientOcclusion: float(1),
      reflectedLight: { indirectDiffuse: { addAssign: added } },
    },
  } as any;

  material.setupLightingModel().indirect(builder);
  expect(added).toHaveBeenCalledOnce();

  // What the full model keeps of the sky's light, by how far it's turned.
  const { reflected } = fitFor(0.9);

  const kept = Array.from(
    { length: 10 },
    (_, i) => 1 - polynomial(reflected, i / 10)
  );

  const mean = kept.reduce((sum, each) => sum + each, 0) / kept.length;
  expect(Math.abs(mean - PLAIN_KEPT)).toBeLessThan(0.01);
});

// Iron roofs bring a lighting model of their own, which three would otherwise
// put the scene's over, or its own.
it("keeps a sheen whether or not the rest is lit as matte", () => {
  const { prototype } = MeshStandardNodeMaterial;
  const own = prototype.setupLightingModel;

  const sheen = {
    where: bool(true),
    f0: float(0.3),
    alpha: float(0.2),
    spread: float(0.5),
    across: vec3(1, 0, 0),
  };

  const before = new MeshStandardNodeMaterial();
  lightWithSheen(before, sheen);

  try {
    lightMattePlainly();
    const after = new MeshStandardNodeMaterial();
    lightWithSheen(after, sheen);

    for (const material of [before, after])
      expect(material.setupLightingModel()).toMatchObject({ sheen });
  } finally {
    prototype.setupLightingModel = own;
  }
});
