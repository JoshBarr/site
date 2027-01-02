import {
  LightingModel,
  type LightingModelDirectInput,
  MeshStandardNodeMaterial,
  type Node,
  type NodeBuilder,
} from "three/webgpu";
import {
  clamp,
  cross,
  D_GGX,
  D_GGX_Anisotropic,
  DFGLUT,
  diffuseContribution,
  F_Schlick,
  float,
  If,
  normalView,
  normalWorld,
  positionViewDirection,
  roughness,
  select,
  V_GGX_SmithCorrelated,
  V_GGX_SmithCorrelated_Anisotropic,
  vec2,
} from "three/tsl";
import { switchedOff } from "../stats";

// three's lighting for a standard material, with what comes to nothing here
// left out. Its physical model works out reflections of an environment map
// and the tint of a metal at every pixel, and the scene has no such map and
// next to no metal: concrete, paint, leaves and grass, lit by the sun and a
// sky that's all diffuse. What's left is the same sums.

/** What an even, non-metal surface throws straight back, face on. */
const F0 = 0.04;

/** Of that at a grazing angle, averaged over all of them (three's 1/21). */
const AVERAGE = F0 + (1 - F0) * 0.047619;

/**
 * For a roughness of (row + 4.5) / 16, the share of the sky's light a
 * surface throws back before it's coloured, and what the sun's highlight is
 * raised by for light bounced about in its grain: each a polynomial in how
 * far it's turned from the eye (1 less the cosine). Both are fitted to
 * three's table (DFGLUT.js), which every pixel would otherwise read; the
 * first is within 0.005 of it from a roughness of 0.55, and 0.009 from 0.35.
 */
const FITS = [
  [0.0288, 0.4302, -2.6128, 4.9722, -2.3689, 0.9991, 0.0042, 0.0016],
  [0.0313, 0.3182, -1.9319, 3.7506, -1.8074, 0.9994, 0.0096, -0.0047],
  [0.032, 0.252, -1.458, 2.7849, -1.3213, 1.0001, 0.0138, -0.0101],
  [0.0318, 0.2037, -1.1209, 2.0867, -0.9671, 1.0015, 0.0173, -0.0155],
  [0.031, 0.1669, -0.8813, 1.5978, -0.7227, 1.0037, 0.0196, -0.0204],
  [0.0294, 0.1414, -0.7191, 1.263, -0.5551, 1.0073, 0.0196, -0.0244],
  [0.0271, 0.1224, -0.6005, 1.0236, -0.4373, 1.0122, 0.0178, -0.0278],
  [0.0242, 0.1093, -0.5159, 0.8536, -0.3544, 1.0191, 0.0129, -0.0299],
  [0.0211, 0.1004, -0.4535, 0.7273, -0.2925, 1.0293, -0.0003, -0.0268],
  [0.0179, 0.0949, -0.4106, 0.6384, -0.2487, 1.0414, -0.0151, -0.0237],
  [0.0148, 0.091, -0.3785, 0.5722, -0.216, 1.057, -0.0357, -0.0185],
  [0.0119, 0.0882, -0.3556, 0.5244, -0.1921, 1.0771, -0.064, -0.0099],
];

/** What a rough surface keeps of the sky's light, over most ways it's turned. */
export const PLAIN_KEPT = 0.97;

/** The smoothest surface they're used for. Below it, the table's read. */
export const SMOOTHEST = 0.5;

/** FITS at a roughness, between its rows as the table is between texels. */
export function fitFor(roughness: number) {
  const row = Math.min(Math.max(roughness * 16 - 4.5, 0), FITS.length - 1);
  const i = Math.min(Math.floor(row), FITS.length - 2);
  const at = FITS[i].map((a, k) => a + (FITS[i + 1][k] - a) * (row - i));

  return { reflected: at.slice(0, 5), raised: at.slice(5) };
}

/** c[0] + c[1] x + c[2] x² + … */
function polynomial(c: number[], x: Node<"float">) {
  return c.reduceRight<Node<"float">>(
    (sum, each, i) => (i === c.length - 1 ? sum : sum.mul(x).add(each)),
    float(c[c.length - 1])
  );
}

/** three's types leave out what these of its nodes come to. */
const typed = <T extends "float" | "vec2" | "vec3">(
  node: Node | ReturnType<typeof F_Schlick>
) =>
  // SAFETY: each is asked for as what its shader function returns.
  node as Node<T>;

/**
 * A glossier finish on part of a material. Small even slopes too fine to
 * draw, like the flutes of a roof's iron, stretch its highlight across them.
 */
export interface Sheen {
  where: Node<"bool">;
  /** What it throws straight back, face on. */
  f0: Node<"float">;
  /** Its roughness squared, and what the slopes add to the square of that. */
  alpha: Node<"float">;
  spread: Node<"float">;
  /** Which way the slopes face, in view space. */
  across: Node<"vec3">;
}

class MatteLighting extends LightingModel {
  private facing!: Node<"float">;
  /** Of the sky's light, what never reaches the colour under the surface. */
  private reflected!: Node<"float">;
  /** What the highlight's raised by. */
  private raised!: Node<"float">;

  /** `even` is the material's roughness, if it's the same all over. */
  constructor(
    private readonly even: number | null,
    private readonly sheen?: Sheen
  ) {
    super();
  }

  start(builder: NodeBuilder) {
    this.facing = clamp(normalView.dot(positionViewDirection), 0, 1).toVar();

    if (this.even !== null && this.even >= SMOOTHEST) {
      const fit = fitFor(this.even);
      const turned = this.facing.oneMinus();
      this.reflected = polynomial(fit.reflected, turned);
      this.raised = polynomial(fit.raised, turned);
    } else {
      const table = vec2(
        typed<"vec2">(DFGLUT({ roughness, dotNV: this.facing }))
      ).toVar();

      const once = table.x.mul(F0).add(table.y);
      const lost = table.x.add(table.y).oneMinus();

      this.reflected = once.add(
        once.mul(AVERAGE).div(lost.mul(AVERAGE).oneMinus()).mul(lost)
      );
      this.raised = lost.oneMinus().reciprocal().sub(1).mul(F0).add(1);
    }

    super.start(builder);
  }

  direct({
    lightDirection,
    lightColor,
    reflectedLight,
  }: LightingModelDirectInput) {
    const toLight = typed<"vec3">(lightDirection);
    const diffuse = typed<"vec3">(reflectedLight.directDiffuse);
    const specular = typed<"vec3">(reflectedLight.directSpecular);

    const dotNL = clamp(normalView.dot(toLight), 0, 1).toVar();

    // A flat-shaded normal's a derivative, and the shadow's lookups are
    // offset along it: work it out before pixels part ways.
    normalWorld.toStack();

    // Nothing reaches a surface turned from the light, so its shadows aren't
    // looked up, and one that's in shadow has no highlight to work out.
    If(dotNL.greaterThan(0), () => {
      const arriving = dotNL.mul(typed<"vec3">(lightColor)).toVar();

      If(arriving.x.greaterThan(0), () => {
        const half = toLight.add(positionViewDirection).normalize().toVar();
        const alpha = roughness.mul(roughness).toVar();

        const mirrored = float(
          typed<"float">(
            F_Schlick({
              f0: this.sheen
                ? select(this.sheen.where, this.sheen.f0, F0)
                : float(F0),
              f90: float(1),
              dotVH: positionViewDirection.dot(half).clamp(),
            })
          )
        ).toVar();

        const even = () =>
          typed<"float">(
            V_GGX_SmithCorrelated({ alpha, dotNL, dotNV: this.facing })
          ).mul(
            typed<"float">(
              D_GGX({ alpha, dotNH: normalView.dot(half).clamp() })
            )
          );

        const shape = this.sheen ? float(0).toVar() : even();

        if (this.sheen) {
          If(this.sheen.where, () => {
            shape.assign(this.stretched(this.sheen!, toLight, half, dotNL));
          }).Else(() => {
            shape.assign(even());
          });
        }

        diffuse.addAssign(
          arriving
            .mul(diffuseContribution)
            .mul(mirrored.oneMinus().mul(1 / Math.PI))
        );

        specular.addAssign(arriving.mul(mirrored.mul(shape).mul(this.raised)));
      });
    });
  }

  /** The highlight's shape, on what has a sheen. */
  private stretched(
    { alpha, spread, across }: Sheen,
    toLight: Node<"vec3">,
    half: Node<"vec3">,
    dotNL: Node<"float">
  ) {
    const t = across
      .sub(normalView.mul(across.dot(normalView)))
      .normalize()
      .toVar();

    const b = cross(normalView, t).toVar();
    const alphaB = alpha.toVar();
    const alphaT = alphaB.mul(alphaB).add(spread).sqrt().toVar();

    return typed<"float">(
      V_GGX_SmithCorrelated_Anisotropic({
        alphaT,
        alphaB,
        dotTV: t.dot(positionViewDirection),
        dotBV: b.dot(positionViewDirection),
        dotTL: t.dot(toLight),
        dotBL: b.dot(toLight),
        dotNV: this.facing,
        dotNL,
      })
    ).mul(
      typed<"float">(
        D_GGX_Anisotropic({
          alphaT,
          alphaB,
          dotNH: normalView.dot(half).clamp(),
          dotTH: t.dot(half),
          dotBH: b.dot(half),
        })
      )
    );
  }

  indirect(builder: NodeBuilder) {
    // SAFETY: LightingContextNode sets these up before the model starts;
    // mirrorsSky is a material's own context (../traffic/seal.ts).
    const { irradiance, ambientOcclusion, reflectedLight, mirrorsSky } =
      builder.context as {
        irradiance: Node<"vec3">;
        ambientOcclusion: Node<"float">;
        reflectedLight: {
          indirectDiffuse: Node<"vec3">;
          indirectSpecular: Node<"vec3">;
        };
        mirrorsSky?: boolean;
      };

    reflectedLight.indirectDiffuse.addAssign(
      irradiance.mul(diffuseContribution).mul(
        this.reflected
          .oneMinus()
          .mul(ambientOcclusion)
          .mul(1 / Math.PI)
      )
    );

    // What the surface throws back uncoloured, which is most of the light off
    // a wet road seen along it. The sky's radiance is taken as what falls on
    // the surface over pi: right for an even sky, and near enough for any
    // other, blurred as wide as a rough surface blurs it.
    if (mirrorsSky) {
      reflectedLight.indirectSpecular.addAssign(
        irradiance.mul(this.reflected.mul(ambientOcclusion).mul(1 / Math.PI))
      );
    }
  }
}

/**
 * The same for what's too far off for a highlight to show, by a light as
 * faint as the Moon: none, and what it would take from the light under it
 * evened out over every way a surface can be turned.
 */
class PlainLighting extends LightingModel {
  direct({
    lightDirection,
    lightColor,
    reflectedLight,
  }: LightingModelDirectInput) {
    const diffuse = typed<"vec3">(reflectedLight.directDiffuse);

    const dotNL = clamp(
      normalView.dot(typed<"vec3">(lightDirection)),
      0,
      1
    ).toVar();

    // As in MatteLighting.
    normalWorld.toStack();

    If(dotNL.greaterThan(0), () => {
      diffuse.addAssign(
        typed<"vec3">(lightColor)
          .mul(dotNL)
          .mul(diffuseContribution)
          .mul(1 / Math.PI)
      );
    });
  }

  indirect(builder: NodeBuilder) {
    // SAFETY: as in MatteLighting.
    const { irradiance, ambientOcclusion, reflectedLight } =
      builder.context as {
        irradiance: Node<"vec3">;
        ambientOcclusion: Node<"float">;
        reflectedLight: { indirectDiffuse: Node<"vec3"> };
      };

    reflectedLight.indirectDiffuse.addAssign(
      irradiance
        .mul(diffuseContribution)
        .mul(ambientOcclusion.mul(PLAIN_KEPT / Math.PI))
    );
  }
}

/** Has a material lit by PlainLighting. */
export function lightPlainly(material: MeshStandardNodeMaterial) {
  const model = (): LightingModel => new PlainLighting();

  // SAFETY: a sibling of the model it's typed to give, as in lightMattePlainly.
  material.setupLightingModel = model as typeof material.setupLightingModel;
}

/** Has part of a matte material lit with a sheen. */
export function lightWithSheen(
  material: MeshStandardNodeMaterial,
  sheen: Sheen
) {
  const model = (): LightingModel =>
    new MatteLighting(
      material.roughnessNode || material.roughnessMap
        ? null
        : material.roughness,
      sheen
    );

  // SAFETY: a sibling of the model it's typed to give, as in lightMattePlainly.
  material.setupLightingModel = model as typeof material.setupLightingModel;
}

/** Whether three's model would add nothing to MatteLighting's for this one. */
export function isMatte(
  material: MeshStandardNodeMaterial,
  hasEnvironment: boolean
) {
  return (
    material.metalness === 0 &&
    !material.metalnessNode &&
    !material.metalnessMap &&
    !material.envMap &&
    !material.envNode &&
    !hasEnvironment
  );
}

/**
 * Has every standard material that's matte lit by MatteLighting, by the one
 * method three asks for it. Call it before any is built.
 */
export function lightMattePlainly() {
  if (typeof location !== "undefined" && switchedOff("matte")) return;

  const { prototype } = MeshStandardNodeMaterial;

  // SAFETY: three passes the builder, which its types leave out.
  const own = prototype.setupLightingModel as (
    builder: NodeBuilder
  ) => LightingModel;

  // SAFETY: the same method, answering with a sibling of the model it names.
  prototype.setupLightingModel = function (
    this: MeshStandardNodeMaterial,
    builder?: NodeBuilder
  ) {
    // SAFETY: an untyped field, null without a Scene.environment.
    const { environmentNode } = builder as { environmentNode?: unknown };

    if (!isMatte(this, !!environmentNode)) {
      const model = own.call(this, builder!);

      // Since r188 three has metal mirror the hemisphere and ambient lights
      // too. The satellites' were set by eye without it, and with it foil
      // and solar panels are up to twice as bright (scope/Telescope.tsx).
      model.indirectRadiance = () => {};

      return model;
    }

    return new MatteLighting(
      this.roughnessNode || this.roughnessMap ? null : this.roughness
    );
  } as typeof prototype.setupLightingModel;
}
