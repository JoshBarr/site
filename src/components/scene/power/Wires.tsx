import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  type BufferGeometry,
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshStandardNodeMaterial,
  PerspectiveCamera,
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
import { VIEW_PRIORITY } from "../frameOrder";
import { devicePixelAngle } from "../landmarks/common";
import { canMultiDraw, InstanceRuns } from "../multiDraw";
import { useRenderer } from "../renderer";
import { precompileHidden } from "../pipelines";
import { switchedOff } from "../stats";
import { cellSeen, intoCells, lookFrom } from "./cells";
import { gridDims, gridGlow, gridLight } from "./energise";
import { WIRE_STRIDE } from "./network";
import { createRibbonGeometry, hangRibbon } from "./ribbon";

/** Quads along each wire: enough that its sag reads as a curve. */
const SEGMENTS = 12;

/**
 * A wire narrower than its pixel fills only so much of it, and should be
 * that faint: but then a line's gone within a kilometre, and they're what
 * the eye follows across the hills. So they fade by this power of it.
 */
const FADE = 0.7;

/** Once a wire fills less than this of its pixel, it's left out. */
const FAINTEST = 0.008;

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

function createWireMaterial(railway: boolean) {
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
    { faintest: FAINTEST }
  );

  material.positionNode = ribbon.position;
  material.normalNode = transformNormalToView(ribbon.normal);

  if (railway) {
    material.colorNode = mix(
      uniform(new Color("#363636")),
      uniform(new Color("#979797")),
      smoothstep(0.04, 0.16, hang.y)
    );
    material.opacityNode = ribbon.coverage.pow(FADE).mul(ribbon.edge);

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
    ribbon.coverage.pow(FADE),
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

/**
 * The conductors and earth wires, every one in a single object: `wires` is
 * WIRE_STRIDE floats to a wire (see network.ts). Where the renderer can
 * (../multiDraw.ts) they're kept in the order of the squares of the map
 * they hang in, and a frame draws the squares the view takes in, no
 * farther off than their wires show (./cells.ts); otherwise (the WebGL
 * fallback, or ?off=wirecull) every wire's drawn. `carrying` is for when
 * the grid's lit (see energise.ts): how hard each wire's line is working at
 * either end (`levels`, a pair to a wire, 0..1) and whether it's the HVDC
 * link's (`link`). Without it, they're any line's at its most.
 */
export function Wires({
  wires,
  carrying,
  railway = false,
}: {
  railway?: boolean;
  wires: Float32Array;
  carrying?: { levels: Float32Array; link: Uint8Array };
}) {
  const link = carrying?.link;
  const levels = carrying?.levels;
  const renderer = useRenderer();
  const camera = useThree((state) => state.camera);

  const { mesh, order, squares } = useMemo(() => {
    const count = wires.length / WIRE_STRIDE;

    const wire = (i: number) =>
      wires.subarray(i * WIRE_STRIDE, (i + 1) * WIRE_STRIDE);

    const sorted =
      canMultiDraw(renderer) && !switchedOff("wirecull")
        ? intoCells(
            Array.from({ length: count }, (_, i) => {
              const [x0, y0, z0, x1, y1, z1, sag] = wire(i);

              // Round its chord, and its sag below that.
              return {
                x: (x0 + x1) / 2,
                y: (y0 + y1) / 2,
                z: (z0 + z1) / 2,
                radius: Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + sag,
              };
            })
          )
        : null;

    // Which wire's at each place among the instances.
    const order = sorted?.order ?? Array.from({ length: count }, (_, i) => i);
    const from = new Float32Array(count * 3);
    const to = new Float32Array(count * 3);
    const hang = new Float32Array(count * 2);
    const carries = new Float32Array(count * 3);

    order.forEach((which, i) => {
      const one = wire(which);

      from.set(one.subarray(0, 3), i * 3);
      to.set(one.subarray(3, 6), i * 3);
      hang.set(one.subarray(6, 8), i * 2);
      // Its levels are filled in below, and again whenever they change.
      carries.set([1, 1, link?.[which] ?? 0], i * 3);
    });

    const strip = createRibbonGeometry(railway ? 1 : SEGMENTS);
    const geometry = sorted ? instanced(strip) : strip;

    geometry.setAttribute("start", new InstancedBufferAttribute(from, 3));
    geometry.setAttribute("end", new InstancedBufferAttribute(to, 3));
    geometry.setAttribute("hang", new InstancedBufferAttribute(hang, 2));
    geometry.setAttribute("carries", new InstancedBufferAttribute(carries, 3));

    const object = new Mesh(geometry, createWireMaterial(railway));

    // Wires are placed in the shader; the geometry's bounds mean nothing.
    object.frustumCulled = false;
    // After the sea, which would otherwise be blended over them.
    object.renderOrder = 2;

    if (!sorted) {
      object.count = count;

      return { mesh: object, order, squares: null };
    }

    const list = new InstanceRuns(sorted.cells.length);

    list.attach(geometry);
    precompileHidden(object);

    return {
      mesh: object,
      order,
      squares: {
        list,
        indices: strip.index!.count,
        // Each with its thickest wire's gauge: what shows from farthest.
        cells: sorted.cells.map((cell) => ({
          cell,
          gauge: Math.max(
            ...order
              .slice(cell.first, cell.first + cell.count)
              .map((which) => wire(which)[7])
          ),
        })),
      },
    };
  }, [wires, link, renderer, railway]);

  useEffect(() => {
    const carries = mesh.geometry.getAttribute("carries");

    order.forEach((which, i) => {
      carries.setXY(i, levels?.[which * 2] ?? 1, levels?.[which * 2 + 1] ?? 1);
    });

    carries.needsUpdate = true;
  }, [mesh, order, levels]);

  useEffect(
    () => () => {
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
    [mesh]
  );

  // The squares in view, for the camera the frame's drawn from.
  useFrame(({ size, viewport }) => {
    if (!squares) return;

    camera.updateMatrixWorld();

    const eye = lookFrom(camera);

    // The shader leaves a wire out once it fills less than FAINTEST of a
    // pixel: a gauge shows this many times itself away, by the pixel's
    // angle as the shader has it or as the lens is now, whichever's finer.
    const now =
      camera instanceof PerspectiveCamera
        ? (2 * Math.tan((camera.fov * Math.PI) / 360)) /
          camera.zoom /
          Math.max(size.height, 1) /
          viewport.dpr
        : devicePixelAngle.value;

    const shows =
      REACH_SPARE / (FAINTEST * Math.min(devicePixelAngle.value, now));

    squares.list.begin();

    for (const { cell, gauge } of squares.cells) {
      if (
        cellSeen(
          cell,
          SQUARE_MARGIN,
          eye,
          railway ? Math.min(2200, gauge * shows) : gauge * shows
        )
      ) {
        squares.list.append(0, squares.indices, cell.first, cell.count);
      }
    }

    mesh.visible = squares.list.end() > 0;
  }, VIEW_PRIORITY);

  return (
    <primitive
      object={mesh}
      name={railway ? "railway overhead" : "power lines"}
    />
  );
}
