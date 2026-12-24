import {
  BufferGeometry,
  Float32BufferAttribute,
  InstancedBufferAttribute,
} from "three/webgpu";
import {
  nztmToWorld,
  TileIndex,
} from "../../../src/components/scene/terrain/manifest";
import { VERTICAL_SCALE } from "../../../src/components/scene/terrain/scale";
import {
  EDGE_LIGHTS,
  END_LIGHTS,
  Light,
  PAPI_LIGHTS,
  TAXIWAY_LIGHTS,
  THRESHOLD_LIGHTS,
} from "./runwayLights";
import { RUNWAY } from "../../../src/city/wellington/airport";

/** Lamps sit this far above the ground, metres. */
const LAMP_HEIGHT = 0.4;

// The buildings' warm white, so the airport sits in with the city.
const WHITE: Colour = [1, 0.96, 0.9];
const GREEN: Colour = [0.1, 1, 0.35];
const RED: Colour = [1, 0.07, 0.03];

type Colour = [number, number, number];

interface Kind {
  colour: Colour;
  /** Smallest drawn size, pixels: dimmer lights are drawn smaller. */
  pixels: number;
  brightness: number;
  /**
   * The row a light stands in: along the runway or across it (none for
   * taxiways, which wind), metres between lights, and how many there are.
   */
  row: { line?: "along" | "across"; spacing: number; count: number };
  /** How far through lighting-up its circuit's switched on, 0..1. */
  on: number;
}

const KINDS = {
  edge: {
    colour: WHITE,
    pixels: 6,
    brightness: 1.6,
    row: { line: "along", spacing: 60, count: EDGE_LIGHTS.length / 2 },
    on: 0.3,
  },
  threshold: {
    colour: GREEN,
    pixels: 7,
    brightness: 2.2,
    row: { line: "across", spacing: 3, count: THRESHOLD_LIGHTS.length / 2 },
    on: 0.3,
  },
  end: {
    colour: RED,
    pixels: 7,
    brightness: 2.2,
    row: { line: "across", spacing: 6, count: END_LIGHTS.length / 2 },
    on: 0.3,
  },
  // Blue in life; white here, so colour marks only the runway's ends.
  taxiway: {
    colour: WHITE,
    pixels: 5,
    brightness: 1.2,
    row: { spacing: 30, count: 6 },
    on: 0.6,
  },
  papi: {
    colour: RED,
    pixels: 8,
    brightness: 3,
    row: { line: "across", spacing: 9, count: 4 },
    on: 0.45,
  },
} satisfies Record<string, Kind>;

/** World direction a bearing (degrees from grid north) points. */
function facingOf(bearing: number): [number, number] {
  const r = (bearing * Math.PI) / 180;

  return [Math.sin(r), -Math.cos(r)];
}

export function prepareAirfield(index: TileIndex) {
  // The runway's axis in the world.
  const [sx, sz] = nztmToWorld(index.manifest, ...RUNWAY.start);

  const [nx, nz] = nztmToWorld(
    index.manifest,
    RUNWAY.start[0] + RUNWAY.axis[0],
    RUNWAY.start[1] + RUNWAY.axis[1]
  );

  const axis = [nx - sx, nz - sz];
  const length = Math.hypot(axis[0], axis[1]);
  const [ax, az] = axis.map((v) => v / length);

  // x, y, z, smallest pixels; r, g, b, switch-on; facing x, z, directed,
  // PAPI angle;
  // row x, z, spacing, count.
  const entries: { a: number[]; b: number[]; c: number[]; d: number[] }[] = [];

  const add = (
    [e, n, ground]: Light,
    { colour, pixels, brightness, row, on: switchOn }: Kind,
    facing?: number,
    angle = 0
  ) => {
    const [x, z] = nztmToWorld(index.manifest, e, n);
    const y = ground * VERTICAL_SCALE + LAMP_HEIGHT;
    const [fx, fz] = facing === undefined ? [0, 0] : facingOf(facing);
    entries.push({
      a: [x, y, z, pixels],
      b: [...colour.map((v) => v * brightness), switchOn],
      c: [fx, fz, facing === undefined ? 0 : 1, (angle * Math.PI) / 180],
      d: [
        ...{ along: [ax, az], across: [-az, ax], none: [0, 0] }[
          row.line ?? "none"
        ],
        row.spacing,
        row.count,
      ],
    });
  };

  EDGE_LIGHTS.forEach((l) => add(l, KINDS.edge));
  TAXIWAY_LIGHTS.forEach((l) => add(l, KINDS.taxiway));
  THRESHOLD_LIGHTS.forEach(([e, n, g, f]) =>
    add([e, n, g], KINDS.threshold, f)
  );
  END_LIGHTS.forEach(([e, n, g, f]) => add([e, n, g], KINDS.end, f));
  PAPI_LIGHTS.forEach(([e, n, g, f, angle]) =>
    add([e, n, g], KINDS.papi, f, angle)
  );

  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(
      entries.flatMap((e) => e.a.slice(0, 3)),
      3
    )
  );

  for (const key of ["a", "b", "c", "d"] as const)
    geometry.setAttribute(
      key,
      new InstancedBufferAttribute(
        Float32Array.from(entries.flatMap((entry) => entry[key])),
        4
      )
    );

  return geometry;
}
