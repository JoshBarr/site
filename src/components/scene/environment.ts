import { perRenderer, rendererNode } from "./rendererResources";
import { bindingsFor } from "./lighting/bindings";
import {
  Color,
  type DepthTexture,
  DirectionalLight,
  DirectionalLightNode,
  HemisphereLight,
  Matrix4,
  type Node,
  type LightShadow,
  type NodeBuilder,
  OrthographicCamera,
  UnsignedShortType,
  Vector3,
} from "three/webgpu";
import {
  BasicShadowFilter,
  Fn,
  If,
  abs,
  context,
  float,
  max,
  mix,
  normalWorld,
  positionWorld,
  shadow,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { SkyProbe } from "./lighting/skyProbe";
import { GROUND_BOUNCE, REFERENCE_SUN } from "./lighting/daylight";
import { switchedOff } from "./stats";
import { layersFor } from "./clouds/density";
import { createCloudShadowMap } from "./clouds/shadow";

// Shared shader expressions resolve the light of the renderer building them.
// CPU readers and writers use bindingsFor(renderer) directly.

/**
 * Unit vector toward the sun (x east, y up, z south), and its light, 1 for
 * the full sun. While the sun's down they're the moon's: what the scene's
 * lit by, whichever it is (see `moonlit`).
 */
export const sunDirection = rendererNode(
  (renderer) => bindingsFor(renderer).sunDirection
);

export const sunIntensity = rendererNode(
  (renderer) => bindingsFor(renderer).sunIntensity
);

/**
 * 1 while the light in sunDirection is the moon's, 0 while it's the sun's:
 * no sun's disc drawn there, and a fainter glow around it in the haze.
 */
export const moonlit = rendererNode(
  (renderer) => bindingsFor(renderer).moonlit
);

/** Sky colour at the horizon and overhead. Also the fog colour. */
export const skyHorizon = uniform(new Color("#3a3a3a"));
export const skyZenith = uniform(new Color("#0a0a0a"));

/**
 * How much of the sky's own light is left, 1 by day to NIGHT_SKY on a
 * moonless night: the sky and the haze it lights go dark, so the haze doesn't
 * hang over the night like a grey fog. The moon lights them back up some, and
 * the city's glow in them is added on top.
 */
export const skyBrightness = rendererNode(
  (renderer) => bindingsFor(renderer).skyBrightness
);

const NIGHT_SKY = 0.2;

/** Of the moonlight (as the light's intensity), the sky's share. */
const MOON_SKY = 0.5;

/**
 * skyBrightness for `night`, 0 by day to 1 at night, and the `moonlight`
 * (the light's intensity while it's the moon's).
 */
export function skyBrightnessFor(night: number, moonlight = 0) {
  return 1 - (1 - NIGHT_SKY) * night + MOON_SKY * moonlight;
}

/**
 * The sea's height, metres above mean sea level (the terrain's zero): the
 * tide, which ./ocean/tide.ts keeps current. The water, and whatever floats
 * on it, sit at this.
 */
export const seaLevel = uniform(0);

/**
 * 0..1: how close to a full grey lid the sky is. Closes the low cloud into a
 * deck and dims the sun.
 */
export const overcast = rendererNode(
  (renderer) => bindingsFor(renderer).overcast
);

/** Overcast amount for a cloud cover fraction: full cover reads as a lid. */
export function overcastFor(cloudCover: number) {
  const t = Math.min(Math.max((cloudCover - 0.7) / 0.3, 0), 1);

  return t * t * (3 - 2 * t);
}

/** A clear sky's light, by day and (with NIGHT_FILL) by night. */
const CLEAR_SKY = 0.25;

/**
 * Diffuse irradiance on level ground. This is the upward value of the
 * probe, also used by level surfaces that shade themselves.
 */
export const skylight = rendererNode(
  (renderer) => bindingsFor(renderer).skylight
);

/**
 * At night, what the eye makes of starlight, the city's light off the cloud
 * and the haze, and its own adapting: an even light that keeps the hills and
 * buildings in shape on a moonless night. It's in the ambient, not the sun's
 * place, so the haze doesn't glow toward a moon that isn't there.
 */
const NIGHT_FILL = 0.3;

/**
 * Skylight for a cloud cover fraction, 0 at night to 1 by day. The day's
 * is `under`, the even light on level ground under the cloud as it's worked
 * out (./cloudLight.ts): the sky through the gaps and what the cloud passes.
 * The night's is set by hand, a little more under a deck.
 */
export function skylightFor(
  cloudCover: number,
  daylight: number,
  under: number
) {
  return (
    under * daylight +
    (CLEAR_SKY + NIGHT_FILL + 0.3 * overcastFor(cloudCover)) * (1 - daylight)
  );
}

/**
 * Objects on this layer are seen only by the water's reflection camera, which
 * sees nothing else (bar the sky). Lets reflections use cheaper stand-ins.
 */
export const REFLECTION_LAYER = 1;

/** The shadow-casting stand-in for the terrain, seen only by shadow cameras. */
export const SHADOW_LAYER = 2;

/**
 * Small casters (towers, turbines) are too fine for the sun's map; they go on
 * this layer and into a finer map that follows the view (see nearShadow).
 */
export const NEAR_SHADOW_LAYER = 3;

/**
 * All the Bucket Fountain's pool mirrors (its cage, buckets and water),
 * and only it does: kept out of the sea's mirror, which would show it
 * fifteen metres under the harbour.
 */
export const POOL_LAYER = 4;

/**
 * The sea's kept mirror (./ocean/keptMirror.ts): the one sheet the sea's
 * mirror draws when the land and buildings are kept in a picture of their
 * own, which it lays over the mirror's sky.
 */
export const KEPT_MIRROR_LAYER = 5;

/**
 * The buildings again, for the mid shadow map alone: it takes them out past
 * the near map's square, where only the terrain's map reached before.
 */
export const MID_SHADOW_LAYER = 6;

export const LIVE_SHADOW_LAYER = 7;

/**
 * Terrain, near and mid shadow resolution, half on touch screens. Set here, before three
 * first builds the maps, and never changed: three resizes a map by destroying
 * its depth texture mid-frame, and a draw still bound to the old one fails
 * its submit ("Destroyed texture ShadowDepthTexture used in a submit").
 */
export const SHADOW_MAP_SIZE = globalThis.matchMedia?.("(pointer: coarse)")
  .matches
  ? 2048
  : 4096;

/** What three gives the reading of a shadow map (ShadowNode.js). */
interface MapRead {
  filterFn: (from: Omit<MapRead, "filterFn">) => Node<"float">;
  shadowCoord: Node<"vec3">;
}

/**
 * `node`, a sun's shadow, without what three spends on what it isn't: its
 * places in the map aren't divided by their w. A sun's shadow camera is
 * orthographic, so that's always one, but the shader can't know it: every
 * lit pixel worked it out and divided by it for each of its maps, which was
 * 0.3 ms of a night's frame at 2880x1408 on an M1 (2026-12-22), nearly all
 * the shadows cost.
 *
 * And its depths are 16 bits, not 32. They're even along the light, so over
 * the near map's 8 km that's steps of 12 cm where its bias is 30 or more, and
 * the mid map's are half a metre to its texels' four: the same picture, in 32
 * MB a map and not 64. No quicker to draw (2026-12-27). Not the live map, a
 * sixteenth the size and for things a few centimetres deep.
 * ?off=shortshadows for 32.
 *
 * `inside` says it's only ever read for surfaces within the map's square.
 */
export function slimMap<T extends object>(
  node: T,
  { camera, mapSize }: Pick<LightShadow, "camera" | "mapSize">,
  inside = false
) {
  // SAFETY: ShadowNode.setupShadowCoord (ShadowNode.js) takes a surface's
  // place in the light's clip space to one in the map; three's types leave it
  // out, and that of setupRenderTarget, which makes the map before anything's
  // drawn to it. A three without them leaves both as they were.
  const made = node as T & {
    setupShadowCoord?: (builder: NodeBuilder, place: Node<"vec4">) => Node;
    setupShadowFilter?: (builder: NodeBuilder, from: MapRead) => Node;
    setupRenderTarget?: (
      shadow: LightShadow,
      builder: NodeBuilder
    ) => { depthTexture: DepthTexture };
  };

  const target = made.setupRenderTarget?.bind(made);

  if (
    target &&
    mapSize.x === SHADOW_MAP_SIZE &&
    (typeof location === "undefined" || !switchedOff("shortshadows"))
  )
    made.setupRenderTarget = (...from) => {
      const drawn = target(...from);
      drawn.depthTexture.type = UnsignedShortType;

      return drawn;
    };

  const coordinate = made.setupShadowCoord?.bind(made);

  if (coordinate && camera instanceof OrthographicCamera) {
    made.setupShadowCoord = (builder, place) =>
      coordinate(builder, vec4(place.xyz, 1));
  }

  // three tests that a surface is inside the map before each read. For one
  // that's only ever read inside, that's 0.1 ms or more of a night frame on
  // an M1 for nothing. (For the others it stays: reading them always and
  // mixing it away outside was dearer than the branch. meter.mjs, 2026-12-27.)
  if (inside && made.setupShadowFilter)
    made.setupShadowFilter = (_, { filterFn, shadowCoord, ...from }) =>
      filterFn({
        ...from,
        // Past its far end nothing's in the way.
        shadowCoord: vec3(shadowCoord.xy, shadowCoord.z.min(1)),
      });

  return node;
}

/**
 * Filters a light's shadow with one hardware-filtered tap (the depth compare
 * samples bilinearly), not three's default five: the same edges in
 * screenshots, and about 2 ms less at 2160x1350 on an M1, since the terrain
 * and the water look both maps up at every pixel.
 */
function filterOnce(light: DirectionalLight) {
  // Assigned, not set: it takes its inputs as the one object three gives a
  // filterNode (ShadowFilterNode.js), and its types have them apart.
  Object.assign(light.shadow, { filterNode: BasicShadowFilter });
}

/**
 * Filters a light's shadow with a tent (a texel's neighbours count half as
 * much as it does), so an edge ramps evenly across about three of them. One
 * hardware tap ramps within a texel, and close up the near map's are 30 cm:
 * a wall's straight shadow came out as steps. The 16 texels it takes in are
 * read as four taps, each put between texels where the hardware's own blend
 * gives them their weights.
 *
 * 0 to 0.5 ms at street level at 2880x1408 on an M1 (2026-12-23), too near
 * the noise to say closer. By moonlight it's the one tap: the shadows are a
 * few greys deep, and under a full Moon fewer than one pixel in a thousand
 * can be told from the tent's by more than four levels. ?off=softedges for
 * the one tap always.
 */
function softenEdges(light: DirectionalLight) {
  const { x: size } = light.shadow.mapSize;

  const tent = Fn(
    ({
      depthTexture,
      shadowCoord,
    }: {
      depthTexture: DepthTexture;
      shadowCoord: Node<"vec3">;
    }) => {
      const read = (place: Node<"vec2">) =>
        texture(depthTexture, place).compare(shadowCoord.z);

      const lit = float(0).toVar();

      If(moonlit.greaterThan(0), () => {
        lit.assign(read(shadowCoord.xy));
      }).Else(() => {
        const at = shadowCoord.xy.mul(size).add(0.5).toVar();
        const corner = at.floor().toVar();
        const across = at.sub(corner).toVar();
        // The weight of the tap before the surface and the one after, and how
        // far each is from the corner, in texels, on both axes at once.
        const before = float(3).sub(across.mul(2)).toVar();
        const after = across.mul(2).add(1).toVar();
        const back = float(2).sub(across).div(before).sub(1.5).toVar();
        const on = across.div(after).add(0.5).toVar();

        const tap = (x: Node<"float">, y: Node<"float">) =>
          read(corner.add(vec2(x, y)).div(size));

        lit.assign(
          tap(back.x, back.y)
            .mul(before.x.mul(before.y))
            .add(tap(on.x, back.y).mul(after.x.mul(before.y)))
            .add(tap(back.x, on.y).mul(before.x.mul(after.y)))
            .add(tap(on.x, on.y).mul(after.x.mul(after.y)))
            .div(16)
        );
      });

      return lit;
    }
  );

  // Assigned, not set, as in filterOnce.
  Object.assign(light.shadow, { filterNode: tent });
}

/**
 * A map that stands in for the sun, never added to the scene, so it lights
 * nothing: whoever owns its casters aims and fits it.
 */
function standIn(layer: number, size = SHADOW_MAP_SIZE) {
  const light = new DirectionalLight();
  light.shadow.camera.layers.set(layer);
  light.shadow.mapSize.setScalar(size);
  light.shadow.autoUpdate = false;
  // Once, empty, so it reads as lit until something fits it.
  light.shadow.needsUpdate = true;
  filterOnce(light);

  return light;
}

// Keep a single pipeline through sunrise. Even with zero light colour
// Three evaluates both direct BRDF lobes unless the entire contribution
// is conditional. The sky probe and emission remain independent.
class Sun extends DirectionalLight {}

class SunNode extends DirectionalLightNode {
  setup(builder: NodeBuilder) {
    const { sunIntensity } = bindingsFor(builder.renderer);

    // SAFETY: LightingContextNode supplies both reflected light accumulators
    // before a light node runs. Initialise the lazy variables
    // outside the branch so their first read after it keeps the lit sum.
    const { reflectedLight } = builder.context as {
      reflectedLight: {
        directDiffuse: Node<"vec3">;
        directSpecular: Node<"vec3">;
      };
    };

    reflectedLight.directDiffuse.toStack();
    reflectedLight.directSpecular.toStack();
    If(sunIntensity.greaterThan(0), () => {
      super.setup(builder);
    });

    return null;
  }
}

Sun.registerNode<Sun>(SunNode);

export const lightsFor = perRenderer(
  (renderer) => {
    const { sunDirection, sunIntensity } = bindingsFor(renderer);

    // Use one stable light across the main view and its reflections, including
    // at night and under a closed deck. ?off=directionalsky restores the old
    // hemisphere for comparison without adding a second source of diffuse light.
    const skyDome =
      typeof location !== "undefined" && switchedOff("directionalsky")
        ? new HemisphereLight(
            new Color(1, 1, 1),
            new Color().setScalar(GROUND_BOUNCE)
          )
        : new SkyProbe();

    /** The sun. Created here so its shadow can be shared (see sunShadow). */
    const sunLight = new Sun();

    // Three shares a lights node across the scene's cameras. Changing its
    // light set inside a reflection made later draws in the main pass rebuild
    // their pipelines every frame, keeping the Bucket Fountain view loading.
    for (const light of [skyDome, sunLight]) {
      light.layers.enable(REFLECTION_LAYER);
      light.layers.enable(KEPT_MIRROR_LAYER);
      light.layers.enable(POOL_LAYER);
    }

    sunLight.shadow.mapSize.setScalar(SHADOW_MAP_SIZE);

    /**
     * The sun's shadow factor (1 lit, 0 shadowed). Lit materials get it through
     * the light; self-shaded ones like the water sample it directly. One node, so
     * one shadow map, rendered once.
     */
    const sunShadow = slimMap(
      shadow(sunLight, sunLight.shadow),
      sunLight.shadow
    );

    filterOnce(sunLight);

    /** Casts the near shadow map: fine, following the view, everything in it. */
    const nearShadowLight = standIn(NEAR_SHADOW_LAYER);

    if (typeof location === "undefined" || !switchedOff("softedges"))
      softenEdges(nearShadowLight);

    /** The near map's shadow factor (1 lit, 0 shadowed). */
    const nearShadow = slimMap(
      shadow(nearShadowLight, nearShadowLight.shadow),
      nearShadowLight.shadow,
      true
    );

    /**
     * Casts the mid shadow map: the buildings alone, over what's in view out to
     * several kilometres, coarser and re-rendered only as they or its fit
     * change (see ./landmarks/nearShadow.ts).
     */
    const midShadowLight = standIn(MID_SHADOW_LAYER);

    /** The mid map's shadow factor. */
    const midShadow = slimMap(
      shadow(midShadowLight, midShadowLight.shadow),
      midShadowLight.shadow
    );

    /**
     * World to the near map's clip space, as last fitted: where a surface is in
     * its square (−1 to 1 across). Identity until it's fitted, which puts
     * everything outside it.
     */
    const nearShadowClip = uniform(new Matrix4());

    // SAFETY: shadow() makes a float node, the light's shadow factor; it's typed
    // as a ShadowNode, which TSL's operators don't take.
    const nearFactor = float(nearShadow as any);

    // SAFETY: as nearFactor.
    const midFactor = float(midShadow as any);

    /** Centre and half-width of the live square in near-map clip coordinates.
     * Zero width means no live casters this frame. Both lights share a basis. */
    const liveBounds = uniform(new Vector3());
    const liveShadowLight = standIn(LIVE_SHADOW_LAYER, SHADOW_MAP_SIZE / 4);

    liveShadowLight.shadow.needsUpdate = false;

    const liveShadow = slimMap(
      shadow(liveShadowLight, liveShadowLight.shadow),
      liveShadowLight.shadow,
      true
    );

    // SAFETY: as nearFactor.
    const liveFactor = float(liveShadow as any);

    /** How far in from the near square's edge the mid map takes over, of half. */
    const HANDOVER = 0.08;

    /**
     * The near map inside its square and the mid map outside it, handed over
     * across a band at its edge so the line between them doesn't show. Both
     * maps hold the buildings, so multiplied they'd darken the near square with
     * the mid map's coarse edges; branched, a surface looks up only the one
     * (both in the band).
     */
    const localShadow = Fn((builder) => {
      // SAFETY: a material's own context (see withFarShadows).
      if ((builder.context as { farShadows?: boolean }).farShadows)
        return midFactor;

      const projected = nearShadowClip.mul(vec4(positionWorld, 1)).xy;
      const across = projected.toVar();
      const edge = max(abs(across.x), abs(across.y));
      const near = float(1).sub(smoothstep(1 - HANDOVER, 1, edge));
      const lit = float(1).toVar();

      If(near.greaterThan(0), () => {
        lit.assign(nearFactor);
      });

      If(near.lessThan(1), () => {
        lit.assign(mix(midFactor, lit, near));
      });

      // Skip the per-pixel bounds test entirely when the live map is empty.
      If(liveBounds.z.greaterThan(0), () => {
        const d = abs(across.sub(liveBounds.xy));
        const inside = max(d.x, d.y).lessThan(liveBounds.z);
        // For a small group, test its bounds independently of the static
        // texture result. Waiting on that lookup stalls even pixels outside.
        If(inside, () => {
          lit.mulAssign(liveFactor);
        });
      });

      return lit;
    })();

    /**
     * The sun let through the clouds at a surface (1 clear, 0 shadowed). With
     * the light under cloud worked out (./cloudLight.ts) that's the map, deck
     * and all: under one there's no sun, and the even light it passes is the
     * sky's. Before, under an overcast deck the dimmed sun stood in for that
     * even light, so the shadows faded out as the deck closed.
     */
    const cloudShadowMap = createCloudShadowMap(
      sunDirection,
      layersFor(renderer)
    );

    const cloudShadow = cloudShadowMap.sample(positionWorld);

    /**
     * The sun at a surface, every shadow on it: the terrain's (the sun's own
     * map), the buildings' and the small things' (near or mid), the clouds'.
     * Lit materials get it through the light; self-shaded ones (the water)
     * multiply it in themselves.
     */
    // A closed deck already blocks all direct light. Test the actual sample
    // so gaps, high ground and the map's edge still get the full shadow test.
    const sunlit = Fn(() => {
      // The bias uses the geometric normal. On flat-shaded water that needs
      // screen derivatives, so compute it before neighbouring pixels diverge.
      normalWorld.toStack();

      // SAFETY: as above.
      const ground = float(sunShadow as any).mul(localShadow);

      return cloudShadow.greaterThan(0).select(ground.mul(cloudShadow), 0);
    })();

    // SunNode already guards the whole contribution, including this lookup.
    // Self-shaded water still needs the separate intensity test below.
    sunLight.shadow.shadowNode = sunlit;

    return {
      sunLight,
      skyDome,
      nearShadowLight,
      midShadowLight,
      liveShadowLight,
      liveBounds,
      nearShadowClip,
      cloudShadowMap,
      // Water keeps its shaded reflection when neither light is up.
      sunlit: sunIntensity.greaterThan(0).select(sunlit, 0),
      dispose() {
        cloudShadowMap.dispose();

        for (const node of [sunShadow, nearShadow, midShadow, liveShadow])
          node.dispose();
      },
    };
  },
  (lights) => lights.dispose()
);

/**
 * For a material only seen from far off: in shadow by the hills' map and the
 * buildings' alone, not the near map or the vehicles' over it.
 */
export const withFarShadows = () => context({ farShadows: true });

export const sunlit = rendererNode((renderer) => lightsFor(renderer).sunlit);

/**
 * Diffuse irradiance on a unit world normal, in the same units as skylight.
 * The comparison mode keeps the original flat fill for self-shaded land.
 */
export function skylightAt(normal: Node<"vec3">) {
  return rendererNode((renderer) => {
    const { skyDome } = lightsFor(renderer);

    return skyDome instanceof SkyProbe
      ? skyDome.irradiance(normal)
      : bindingsFor(renderer).skylight;
  });
}

export const cloudShadowMap = {
  sample: (p) =>
    rendererNode((renderer) => lightsFor(renderer).cloudShadowMap.sample(p)),
  sampleMid: (p) =>
    rendererNode((renderer) => lightsFor(renderer).cloudShadowMap.sampleMid(p)),
};

/**
 * Radiance of a level white Lambertian surface. The direct light is in
 * units of full sun and sunlit already includes the local cloud shadow.
 * The sky supplies the diffuse light under the clouds.
 */
export const levelLambert = sunIntensity
  .mul(REFERENCE_SUN)
  .mul(max(sunDirection.y, 0))
  .mul(sunlit)
  .add(skylight)
  .div(Math.PI);
