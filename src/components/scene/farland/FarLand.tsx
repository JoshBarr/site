import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { Mesh, MeshBasicNodeMaterial, type Node } from "three/webgpu";
import {
  cameraPosition,
  dot,
  max,
  min,
  mix,
  normalGeometry,
  normalize,
  positionGeometry,
  positionWorld,
  smoothstep,
  step,
  uniform,
  varying,
  vec3,
} from "three/tsl";
import {
  skyBrightness,
  skylightAt,
  sunDirection,
  sunIntensity,
} from "../environment";
import { sunUnderCloud } from "../cloudLight";
import { REFERENCE_SUN } from "../lighting/daylight";
import { track } from "../loading";
import { skyAlong } from "../sky/backdrop";
import type { TileIndex } from "../terrain/manifest";
import { VERTICAL_SCALE } from "../terrain/scale";
import { clearTo, earthDrop } from "./air";
import { farLandGeometry, type FarLandMesh, loadFarLand } from "./mesh";

// The South Island on the horizon: the Marlborough Sounds across Cook
// Strait, 30 to 60 km off, and behind them the Richmond and Kaikōura ranges,
// out to 190 km. One coarse mesh (see ./mesh.ts), far past the terrain's
// edge, where it's always seen through a lot of air (./air.ts): a grey shape
// a little darker than the sky, its tops clearer than its feet, gone in bad
// weather. The sea (../ocean) runs on out around it.

/** However clear the air or high the camera, it shows no more than this. */
const MOST = 0.6;

/** How far under the sea the land's drawn, m. */
const UNDER = 3;

/** Albedos, in the terrain's greys: bush and pasture, bare tops, snow. */
const BUSH = 0.07;
const ROCK = 0.2;
const SNOW = 0.8;

/** Where the bush gives out to rock and scree, m. */
const BUSHLINE = [900, 1500];

/**
 * The snowline through the year, m: down to SNOW_LOW in late August, up to
 * SNOW_HIGH (only Tapuae-o-Uenuku's top) in late February. A guess at an
 * average year.
 */
const SNOW_LOW = 1200;
const SNOW_HIGH = 2600;
const SNOW_HIGHEST_DAY = 55;

/** The snow thins out over this much height either side of its line, m. */
const SNOW_EDGE = 150;

const DAY = 86_400_000;
const YEAR = 365.25;

/** The height snow lies above at `time`, m. */
export function snowlineAt(time: Date) {
  const day = (time.getTime() - Date.UTC(time.getUTCFullYear(), 0, 1)) / DAY;
  const season = Math.cos(((day - SNOW_HIGHEST_DAY) / YEAR) * 2 * Math.PI);

  return (SNOW_HIGH + SNOW_LOW) / 2 + ((SNOW_HIGH - SNOW_LOW) / 2) * season;
}

function createMaterial(rootSize: number, snowline: Node<"float">) {
  const material = new MeshBasicNodeMaterial();

  // Its own haze, below: the scene's fog fades everything out at the
  // terrain's edge, which this is past.
  material.fog = false;

  // As surveyed: metres above the sea, on a flat Earth.
  const height = positionGeometry.y;

  // Stood on the scene's flat sea, it sinks with distance as the Earth
  // curves away, and its sea with it.
  const lifted = height.mul(VERTICAL_SCALE);

  material.positionNode = vec3(
    positionGeometry.x,
    lifted.sub(earthDrop(positionGeometry.xz, rootSize)),
    positionGeometry.z
  );

  // Through the haze to where it really is, not where it's drawn.
  const shows = varying(
    min(clearTo(vec3(positionGeometry.x, lifted, positionGeometry.z)), MOST)
  );

  // Both lights see the surveyed slope. The mesh is in world axes and the
  // camera-dependent drop above must never turn a slope away from the sky.
  // Keep the night attenuation on the diffuse term alone: the eye doesn't
  // adapt to snow 100 km away.
  const light = varying(
    max(dot(normalGeometry, sunDirection), 0)
      // What gets under the cloud here: there's no saying what's over it.
      .mul(sunIntensity.mul(sunUnderCloud))
      .mul(REFERENCE_SUN / Math.PI)
      .add(skylightAt(normalGeometry).mul(skyBrightness).div(Math.PI))
  );

  const level = varying(height);

  const albedo = mix(
    mix(BUSH, ROCK, smoothstep(BUSHLINE[0], BUSHLINE[1], level)),
    SNOW,
    smoothstep(snowline.sub(SNOW_EDGE), snowline.add(SNOW_EDGE), level)
  );

  // What's left of it, over the sky that's behind it: less the sun's disc
  // and the moon, which set behind the ranges.
  const behind = skyAlong(normalize(positionWorld.sub(cameraPosition)));

  material.colorNode = mix(behind, vec3(albedo.mul(light)), shows);

  // The coasts: the mesh's triangles run on out to sea, under it. Drawn to
  // a little under, for the scene's sea, where it reaches, to lap at a low
  // tide.
  material.opacityNode = step(-UNDER, level);
  material.alphaTest = 0.5;

  return material;
}

function createMesh(land: FarLandMesh) {
  const snowline = uniform(SNOW_HIGH);
  const material = createMaterial(land.rootSize, snowline);
  const mesh = new Mesh(farLandGeometry(land), material);

  // The shader moves it: its bounds aren't where it's drawn.
  mesh.frustumCulled = false;

  return { mesh, snowline };
}

/** Start the one fetch with the terrain so the opening drawing can share it. */
export function useFarLand(index: TileIndex, enabled: boolean) {
  const [land, setLand] = useState<FarLandMesh | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;

    track(loadFarLand(index.manifest)).then(
      (loaded) => {
        if (!stopped) setLand(loaded);
      },
      (e) => console.error("[far land]", e)
    );

    return () => {
      stopped = true;
    };
  }, [index, enabled]);

  return enabled ? land : null;
}

export function FarLand({ land, time }: { land: FarLandMesh; time: Date }) {
  const { mesh, snowline } = useMemo(() => createMesh(land), [land]);

  useEffect(
    () => () => {
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
    [mesh]
  );

  const snow = snowlineAt(time);

  useLayoutEffect(() => {
    snowline.value = snow;
  }, [snow, snowline]);

  return <primitive object={mesh} name="South Island" />;
}
