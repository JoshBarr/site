import { useEffect, useLayoutEffect, useMemo } from "react";
import { Color } from "three/webgpu";
import { GROUND_BOUNCE } from "./daylight";
import { ModelBuilder } from "../models/builder";
import { sunDirection } from "../sun";
import { diffuseSky } from "./diffuse";
import { SkyProbe } from "./skyProbe";
import { lightingAt, type Lighting } from "./snapshot";

export type PreviewLightMode = "studio" | "hemisphere" | "directional";

export type PreviewSky = "noon" | "low" | "overcast";

const bounce = new Color().setScalar(GROUND_BOUNCE);

/** Wellington in November. The low sun is about 8° above the horizon. */
export function previewLighting(sky: PreviewSky) {
  const time = sky === "low" ? "2026-11-10T06:22:00Z" : "2026-11-10T00:00:00Z";

  return lightingAt(
    new Date(time),
    {
      time,
      cloudCover: sky === "overcast" ? 1 : 0,
      cloudBase: 900,
      visibility: 30000,
      humidity: 0.7,
      precipitation: 0,
      wind: { speed: 0, direction: 0 },
      windAloft: { speed: 0, direction: 0 },
    },
    900
  );
}

/** Keep the same light in the renderer as the bearing changes. */
function DirectionalSky({
  lighting,
  azimuth,
}: {
  lighting: Lighting;
  azimuth: number;
}) {
  const probe = useMemo(() => new SkyProbe(), []);

  useLayoutEffect(() => {
    const sun = { ...lighting.sun, azimuth };

    probe.setSky(diffuseSky({ ...lighting, sun }));
  }, [probe, lighting, azimuth]);

  return <primitive object={probe} />;
}

export function PreviewLights({
  mode = "directional",
  sky = "low",
  azimuth = 300,
}: {
  mode?: PreviewLightMode;
  sky?: PreviewSky;
  azimuth?: number;
}) {
  const studio = mode === "studio";

  const lighting = useMemo(
    () => (studio ? null : previewLighting(sky)),
    [studio, sky]
  );

  if (!lighting) {
    return (
      <>
        <hemisphereLight intensity={1.65} groundColor="#ababab" />
        <directionalLight position={[-3, 6, -4]} intensity={2.2} />
      </>
    );
  }

  // There is no local shadow map here. The closed deck blocks the beam.
  const direction = sunDirection({ ...lighting.sun, azimuth });

  return (
    <>
      {mode === "directional" ? (
        <DirectionalSky lighting={lighting} azimuth={azimuth} />
      ) : (
        <hemisphereLight intensity={lighting.skylight} groundColor={bounce} />
      )}
      <directionalLight
        position={direction}
        intensity={sky === "overcast" ? 0 : lighting.light.intensity}
      />
    </>
  );
}

/** A matte corner and roof for judging the light on perpendicular planes. */
function facade() {
  const model = new ModelBuilder();

  model.use(0xbdbdbd).box([-0.33, 0, -0.33], [0.33, 0.91, 0.33]);
  model.use(0x888888).box([-0.35, 0.91, -0.35], [0.35, 0.94, 0.35]);
  model.use(0xa0a0a0).box([-0.15, 0.94, -0.08], [0.12, 1, 0.17]);

  for (let floor = 0; floor < 4; floor++) {
    const y = floor * 0.22 + 0.064;

    model.use(0x4d4d4d);

    for (const x of [-0.21, 0, 0.21]) {
      const base = x === 0 && floor === 0 ? 0 : y;

      model.box([x - 0.06, base, -0.334], [x + 0.06, y + 0.11, 0.334]);
      model.box([-0.334, base, x - 0.06], [0.334, y + 0.11, x + 0.06]);
    }
  }

  return model.build();
}

export function PreviewFacade() {
  const geometry = useMemo(facade, []);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh geometry={geometry}>
      <meshLambertMaterial vertexColors />
    </mesh>
  );
}
