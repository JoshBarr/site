import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  type BufferGeometry,
  Color,
  DoubleSide,
  Vector3,
  InstancedBufferGeometry,
  Mesh,
  MeshStandardNodeMaterial,
} from "three/webgpu";
import {
  attribute,
  mix,
  positionGeometry,
  smoothstep,
  transformNormalToView,
  uniform,
  varying,
} from "three/tsl";
import { VISIBILITY_PRIORITY } from "../frameOrder";
import { devicePixelAngle, focalPixels } from "../landmarks/common";
import { canMultiDraw, InstanceRuns } from "../multiDraw";
import { bindingsFor } from "../lighting/bindings";
import { useRenderer } from "../renderer";
import { precompileHidden } from "../pipelines";
import { switchedOff } from "../stats";
import { cellSeen, lookFrom } from "./cells";
import { gridGlowing, gridDims, gridGlow, gridLight } from "./energise";
import type { Models } from "../assets/modelPack";
import { wireInstances, type WireCell } from "./wireInstances";
import { darkWire, litWire, wireReach } from "./lod";
import { hangRibbon } from "./ribbon";

/**
 * A wire narrower than its pixel fills only so much of it, and should be
 * that faint: but then a line's gone within a kilometre, and they're what
 * the eye follows across the hills. So they fade by this power of it.
 */
const FADE = 0.7;

/**
 * Lit (see energise.ts), a wire's a line of light, and fades by this power
 * instead: a line can be followed to the skyline.
 */
const LIT_FADE = 0.3;

/** Weathered aluminium, dark as it reads against hills and sky. */
const COLOUR = "#474c4f";

/**
 * A square of wires is taken to be this much bigger all round, m, and to be
 * seen this many times as far off as its thickest wire is drawn: room for a
 * ribbon's width, and for the lens to have changed since the pixel's angle
 * was last worked out.
 */
const SQUARE_MARGIN = 50;
const REACH_SPARE = 1.25;

export function createWireMaterial(railway: boolean) {
  const material = new MeshStandardNodeMaterial({
    roughness: 0.5,
    metalness: 0,
    side: DoubleSide,
    // Blended and two-sided, three would draw them twice, back faces then
    // front: a ribbon turned to the camera shows one face, so once does.
    // (No less GPU time that the cost table could find, 2026-12-02: a
    // draw fewer.)
    forceSinglePass: true,
    // Blended, not dithered like the towers: a faint line stays a line.
    transparent: true,
    depthWrite: false,
  });

  const hang = attribute("hang", "vec2");

  const ribbon = hangRibbon(
    attribute("start", "vec3"),
    attribute("end", "vec3"),
    hang.x,
    hang.y,
    { faintest: litWire.minDevicePixels }
  );

  material.positionNode = ribbon.position;
  material.normalNode = transformNormalToView(ribbon.normal);

  const cutoff = darkWire.minDevicePixels;

  const unlit = ribbon.coverage
    .pow(FADE)
    .mul(smoothstep(cutoff, 2 * cutoff, ribbon.coverage));

  if (railway) {
    material.colorNode = mix(
      uniform(new Color("#363636")),
      uniform(new Color("#979797")),
      smoothstep(0.04, 0.16, hang.y)
    );
    material.opacityNode = unlit.mul(ribbon.edge);

    return material;
  }

  // How hard its line's working at either end, and whether it's the HVDC
  // link's: for when the grid's lit.
  const carries = attribute("carries", "vec3");

  const glow: any = varying(
    gridGlow(ribbon.position, {
      level: mix(carries.x, carries.y, positionGeometry.x),
      link: carries.z,
    })
  );

  material.colorNode = uniform(new Color(COLOUR)).mul(gridDims(glow));
  material.emissiveNode = gridLight(glow);
  material.opacityNode = mix(
    unlit,
    ribbon.coverage.pow(LIT_FADE),
    glow.clamp(0, 1)
  ).mul(ribbon.edge);

  return material;
}

/** The ribbon's strip, for instances drawn from a list of indirect draws. */
function instanced(strip: BufferGeometry) {
  const geometry = new InstancedBufferGeometry();

  for (const [name, values] of Object.entries(strip.attributes)) {
    geometry.setAttribute(name, values);
  }

  geometry.setIndex(strip.index);

  return geometry;
}

/** The scene streams pre-sorted runs. Only the standalone preview supplies raw wires. */
export function Wires(
  props: { wires: Float32Array } | { models: Models<WireCell[]> }
) {
  const railway = "models" in props;
  const models = railway ? props.models : null;
  const wires = railway ? null : props.wires;
  const renderer = useRenderer();
  const { sunIntensity } = bindingsFor(renderer);
  const camera = useThree((state) => state.camera);

  const { mesh, squares } = useMemo(() => {
    const { geometry: strip, cells } = models
      ? { geometry: models.geometry("wires"), cells: models.metadata }
      : wireInstances(wires!, false);

    const count = strip.getAttribute("start").count;
    const sorted = canMultiDraw(renderer) && !switchedOff("wirecull");
    const geometry = sorted ? instanced(strip) : strip;
    const object = new Mesh(geometry, createWireMaterial(railway));

    // Wires are placed in the shader; the geometry's bounds mean nothing.
    object.frustumCulled = false;
    // After the sea, which would otherwise be blended over them.
    object.renderOrder = 2;

    if (!sorted) {
      object.count = count;

      return { mesh: object, squares: null };
    }

    const list = new InstanceRuns(cells.length);

    list.attach(geometry);
    precompileHidden(object);

    return {
      mesh: object,

      squares: {
        list,
        indices: strip.index!.count,
        cells: cells.map(({ centre, gauge, ...cell }) => ({
          cell: { ...cell, centre: new Vector3(...centre) },
          gauge,
        })),
      },
    };
  }, [renderer, railway, models, wires]);

  useEffect(
    () => () => {
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
    [mesh]
  );

  // The squares in view, for the camera the frame's drawn from.
  useFrame((state) => {
    if (!squares) return;

    const eye = lookFrom(camera);

    // Use the finer of the shader's pixel angle and the current lens.
    const focal =
      REACH_SPARE * Math.max(focalPixels(state), 1 / devicePixelAngle.value);

    squares.list.begin();

    for (const { cell, gauge } of squares.cells) {
      const reach = wireReach(
        gauge,
        focal,
        railway,
        !railway && gridGlowing(false, sunIntensity.value)
      );

      if (cellSeen(cell, SQUARE_MARGIN, eye, reach)) {
        squares.list.append(0, squares.indices, cell.first, cell.count);
      }
    }

    mesh.visible = squares.list.end() > 0;
  }, VISIBILITY_PRIORITY);

  return (
    <primitive
      object={mesh}
      name={railway ? "railway overhead" : "power lines"}
    />
  );
}
