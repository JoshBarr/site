import { useEffect, useMemo } from "react";
import {
  AdditiveBlending,
  DoubleSide,
  InstancedBufferAttribute,
  Mesh,
  MeshBasicNodeMaterial,
  Sprite,
  SpriteNodeMaterial,
} from "three/webgpu";
import {
  cameraPosition,
  exp,
  float,
  instancedBufferAttribute,
  max,
  positionWorld,
  smoothstep,
  sqrt,
  uniform,
  uv,
  vec3,
} from "three/tsl";
import { windowLights } from "../buildings/wall";
import { hazeTransmittance } from "../haze";
import { pixelAngle } from "../landmarks/common";
import type { Models } from "../assets/modelPack";
import type { VenueKey } from "../../../lib/events";

export interface StadiumData {
  key: VenueKey;
  centre: [number, number];
  banks: number[];
}

// The stadium on a game night: the pitch bright under its floodlights, and
// the lights themselves, a ring of banks along the roof's inner edge. Where
// the banks are and how bright it all is are guesses from photos.

/** 0..1: how far the floodlights are on (the Events layer sets it). */
export const stadiumLit = uniform(0);

/** The pitch under them, as the eye sees it at night: far the brightest grass. */
const PITCH = 0.35;

/** LED floodlights: a cold white. */
const COLD = vec3(0.92, 0.96, 1);

/** Each bank's glare is never smaller than this many pixels across. */
const MIN_PIXELS = 9;
const SIZE = 5;

/** Brightness of a bank's glare at its centre. */
const GLARE = 2.5;

/** The stadium's pitch and floodlight banks, lit as stadiumLit says. */
export function Stadium({ models }: { models: Models<StadiumData> }) {
  const objects = useMemo(() => {
    const geometry = models.geometry("pitch");
    const { banks } = models.metadata;
    const lit = stadiumLit.mul(windowLights);
    const seen = hazeTransmittance(cameraPosition, positionWorld);

    // The outline's winding flips going to world z (south): either face.
    const pitchMaterial = new MeshBasicNodeMaterial({
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    pitchMaterial.fog = false;
    pitchMaterial.colorNode = COLD.mul(lit.mul(PITCH)).mul(seen);

    const field = new Mesh(geometry, pitchMaterial);
    field.renderOrder = 5;

    const position = instancedBufferAttribute<"vec3">(
      new InstancedBufferAttribute(new Float32Array(banks), 3),
      "vec3"
    );

    const glareMaterial = new SpriteNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });

    glareMaterial.fog = false;
    glareMaterial.positionNode = position;
    glareMaterial.scaleNode = max(
      float(SIZE),
      cameraPosition.distance(position).mul(pixelAngle).mul(MIN_PIXELS)
    );

    const r = uv().sub(0.5).length().mul(2);
    const glow = exp(r.mul(r).mul(-30)).add(exp(r.mul(-5)).mul(0.3));

    glareMaterial.colorNode = COLD.mul(
      glow.mul(float(1).sub(smoothstep(0.85, 1, r))).mul(lit.mul(GLARE))
    ).mul(sqrt(hazeTransmittance(cameraPosition, position)));

    const glare = new Sprite(glareMaterial);
    glare.count = banks.length / 3;
    glare.frustumCulled = false;
    glare.renderOrder = 10;

    return { field, glare };
  }, [models]);

  useEffect(
    () => () => {
      objects.field.geometry.dispose();
      objects.field.material.dispose();
      objects.glare.material.dispose();
    },
    [objects]
  );

  return (
    <>
      <primitive object={objects.field} name="stadium pitch" />
      <primitive object={objects.glare} name="stadium floodlights" />
    </>
  );
}
