import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  InstancedBufferAttribute,
  Sprite,
  SpriteNodeMaterial,
} from "three/webgpu";
import {
  atan,
  cameraPosition,
  float,
  instancedBufferAttribute,
  max,
  mix,
  smoothstep,
  sqrt,
  step,
  uniform,
  vec2,
  vec3,
} from "three/tsl";
import { hazeTransmittance } from "../haze";
import { distantDim, lampGlow, rowShare } from "../lamps";
import { pixelAngle } from "../landmarks/common";
import type { Models } from "../assets/modelPack";

const SIZE = 2;

/**
 * Wellington Airport's runway and taxiway lights, and its PAPIs: four boxes
 * beside each touchdown that show white above their angle and red below, so
 * an approach on the glide path sees two of each. Threshold, end and PAPI
 * lights shine one way only. `lights` (0..1), how far through lighting-up,
 * turns them on a circuit at a time, for night: the runway's (edges, ends
 * and thresholds) first, then the PAPIs, then the taxiways.
 */
export function AirfieldLights({
  models,
  lights = 0,
}: {
  models: Models;
  lights?: number;
}) {
  const on = useMemo(() => uniform(0), []);

  useEffect(() => {
    on.value = lights;
  }, [on, lights]);

  const sprite = useMemo(() => {
    const lights = models.geometry("lights");

    const attribute = (key: string) => {
      const values = lights.getAttribute(key);

      if (!(values instanceof InstancedBufferAttribute))
        throw Error("Expected instanced runway lights");

      return instancedBufferAttribute<"vec4">(values, "vec4");
    };

    const a = attribute("a");
    const b = attribute("b");
    const c = attribute("c");
    const d = attribute("d");
    const position = a.xyz;

    const material = new SpriteNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });

    material.fog = false;
    material.positionNode = position;
    const toCamera = cameraPosition.sub(position);
    const distance = toCamera.length();
    const scale = max(float(SIZE), distance.mul(pixelAngle).mul(a.w));
    material.scaleNode = scale;

    // Taxiway lights stand in no straight row; a row never dims below one
    // light's worth.
    const share = rowShare({
      toCamera,
      distance,
      row: vec3(d.x, 0, d.y),
      spacing: d.z,
      size: scale,
      least: float(1).div(d.w),
    });

    // Directed lights fade out as the view swings round behind them.
    const level = vec2(toCamera.x, toCamera.z);
    const toward = level.normalize().dot(c.xy);
    const shown = mix(float(1), smoothstep(-0.2, 0.4, toward), c.z);

    // PAPI boxes: white seen from above their angle, red below, with a thin
    // pink band between.
    const elevation = atan(toCamera.y, level.length());
    const papi = smoothstep(-0.001, 0.001, elevation.sub(c.w));

    const colour = mix(
      b.xyz,
      vec3(1, 0.96, 0.9).mul(b.x),
      papi.mul(c.w.sign())
    );

    material.colorNode = colour
      .mul(
        lampGlow(0.3)
          .mul(shown)
          .mul(step(b.w, on))
          .mul(share)
          .mul(distantDim(distance))
      )
      .mul(sqrt(hazeTransmittance(cameraPosition, position)));

    const object = new Sprite(material);
    object.count = lights.getAttribute("a").count;
    object.frustumCulled = false;
    object.renderOrder = 10;

    return object;
  }, [models, on]);

  // Sprites share one quad geometry; only the material is ours.
  useEffect(() => () => sprite.material.dispose(), [sprite]);

  useFrame(() => {
    sprite.visible = on.value > 0;
  });

  return <primitive object={sprite} name="airfield lights" />;
}
