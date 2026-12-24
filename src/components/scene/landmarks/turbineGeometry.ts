import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  Vector2,
} from "three/webgpu";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { TurbineModel } from "./turbineModels";

/** Towers run this far below their base so uneven ground can't show a gap. */
const FOOTING = 12;

export function towerTop(model: TurbineModel) {
  return model.hubHeight - model.hubAbove;
}

/** Top of the nacelle above the yaw bearing, where the warning light sits. */
export function nacelleTop(model: TurbineModel) {
  return model.nacelle === "box" ? model.hubAbove + 2 : model.hubAbove + 2.2;
}

/** Tapered tube from below ground to the yaw bearing. */
function createTowerGeometry(model: TurbineModel, coarse: boolean) {
  const height = towerTop(model);

  // Keep the taper going below ground.
  const below =
    model.towerBaseRadius +
    ((model.towerBaseRadius - model.towerTopRadius) * FOOTING) / height;

  const geometry = new CylinderGeometry(
    model.towerTopRadius,
    below,
    height + FOOTING,
    coarse ? 8 : 32,
    1,
    true
  );

  geometry.translate(0, (height - FOOTING) / 2, 0);

  return geometry;
}

/** Surface of revolution about +z from [radius, z] pairs, z increasing. */
function revolve(profile: [number, number][], segments = 32) {
  const geometry = new LatheGeometry(
    profile.map(([r, z]) => new Vector2(r, z)),
    segments
  );

  // Lathe turns about +y; lay it along +z.
  return geometry.rotateX(Math.PI / 2);
}

/**
 * Nacelle and spinner in the nacelle frame (origin on the yaw bearing). The
 * spinner is round, so it can sit still here while the blades turn.
 */
function createNacelleGeometry(model: TurbineModel, coarse: boolean) {
  const lathe = (points: [number, number][]) =>
    revolve(points, coarse ? 8 : 32);

  const { hubAbove, overhang, tilt } = model;

  let body: BufferGeometry;
  let spinner: BufferGeometry;

  if (model.nacelle === "box") {
    // Siemens: long rounded box, rotor out ahead of the tower.
    body = new RoundedBoxGeometry(3.6, 3.9, 10, coarse ? 1 : 2, 0.5);
    body.translate(0, hubAbove, -1.7);
    spinner = lathe([
      [1.75, -1.2],
      [1.85, -0.3],
      [1.75, 0.6],
      [1.45, 1.4],
      [1.0, 2.0],
      [0.45, 2.4],
      [0, 2.55],
    ]);
  } else {
    // Enercon: the "egg", widest around the ring generator up front.
    body = lathe([
      [0, -3.6],
      [0.9, -3.3],
      [1.55, -2.6],
      [1.95, -1.6],
      [2.15, -0.4],
      [2.15, 0.8],
      [2.0, 1.8],
      [1.8, 2.6],
      [1.6, 2.8],
    ]);
    body.translate(0, hubAbove, 0);
    spinner = lathe([
      [1.65, -0.7],
      [1.7, 0],
      [1.5, 0.8],
      [1.05, 1.4],
      [0.5, 1.8],
      [0, 1.95],
    ]);
  }

  // Same placement the blades get in the shader.
  spinner.translate(0, 0, overhang).rotateX(-tilt).translate(0, hubAbove, 0);

  // Lathe and box carry different attributes; positions and normals suffice.
  const parts = [body, spinner].map((part) => {
    const g = part.index ? part.toNonIndexed() : part;

    for (const name of Object.keys(g.attributes)) {
      if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    }

    return g;
  });

  return mergeGeometries(parts);
}

/** NACA four-digit half-thickness at x (0 leading edge, 1 trailing). */
function halfThickness(x: number, ratio: number) {
  return (
    5 *
    ratio *
    (0.2969 * Math.sqrt(x) -
      0.126 * x -
      0.3516 * x ** 2 +
      0.2843 * x ** 3 -
      0.1036 * x ** 4)
  );
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);

  return t * t * (3 - 2 * t);
};

/**
 * One blade in its own frame: span along +y from the axis, chord along x
 * with the leading edge toward +x, the pitch axis at 30% chord. The rotor
 * turns clockwise seen from upwind (+z), so the leading edge leads.
 */
function createBladeGeometry(model: TurbineModel, around = 20) {
  const { rotorRadius: R, rootRadius, maxChord, maxChordAt: xm } = model;
  const x0 = rootRadius / R;
  const rootDiameter = 0.55 * maxChord;
  const rootEnd = x0 + 0.03;

  // Stations along the span, as fractions of the radius.
  const stations = [x0, rootEnd, x0 + (xm - x0) * 0.6, xm];

  for (const x of [0.28, 0.38, 0.5, 0.62, 0.74, 0.84, 0.92, 0.97, 1]) {
    if (x > xm + 0.02) stations.push(x);
  }

  const positions: number[] = [];

  for (const x of stations) {
    // Round root flaring into the widest chord, then tapering roughly as 1/r.
    const out = smoothstep(rootEnd, xm, x);
    const tipRound = x > 0.97 ? 0.45 : 1;

    const chord =
      (x <= xm
        ? rootDiameter + (maxChord - rootDiameter) * out
        : maxChord * (xm / x) ** 0.85) * tipRound;

    const ratio = 0.4 - 0.22 * smoothstep(xm, 0.7, x);
    const round = 1 - out;

    const twist =
      ((12 * Math.PI) / 180) * Math.max((1 - x) / (1 - xm), 0) ** 1.6;

    for (let j = 0; j < around; j++) {
      const a = (2 * Math.PI * j) / around;
      const along = (1 - Math.cos(a)) / 2;
      const side = a < Math.PI ? 1 : -1;
      const foilX = (0.3 - along) * chord;
      const foilZ = side * halfThickness(along, ratio) * chord;
      const circleX = 0.5 * chord * Math.cos(a);
      const circleZ = 0.5 * chord * Math.sin(a);
      const px = foilX + (circleX - foilX) * round;
      const pz = foilZ + (circleZ - foilZ) * round;
      // Twist turns the leading edge toward the wind (+z) near the root.
      positions.push(
        px * Math.cos(twist) - pz * Math.sin(twist),
        x * R,
        px * Math.sin(twist) + pz * Math.cos(twist)
      );
    }
  }

  // Tip point closes the last section.
  const tip = positions.length / 3;
  positions.push(0, R + 0.05, 0);

  const indices: number[] = [];

  const at = (k: number, j: number) =>
    k === stations.length ? tip : k * around + (j % around);

  for (let k = 0; k < stations.length; k++) {
    for (let j = 0; j < around; j++) {
      if (k === stations.length - 1) {
        indices.push(at(k, j), tip, at(k, j + 1));
      } else {
        indices.push(at(k, j), at(k + 1, j), at(k, j + 1));
        indices.push(at(k, j + 1), at(k + 1, j), at(k + 1, j + 1));
      }
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return geometry;
}

/** Mean chord over the outer blade, for keeping blades a pixel wide. */
function typicalChord(model: TurbineModel) {
  return model.maxChord * 0.5;
}

/** A turbine's parts, as `createTurbineGeometry` tags its vertices. */
export const TOWER = 0;
export const NACELLE = 1;

/** Blade b is BLADE + b. */
export const BLADE = 2;

/**
 * A whole turbine as one geometry, its parts told apart in the shader by
 * each vertex's `part`: (TOWER, NACELLE or BLADE + its number; how wide it
 * is, m, for keeping it a pixel wide). The tower and nacelle stand on the
 * tower's base; each blade's in its own frame, as `createBladeGeometry`
 * makes it, turned to its place on the rotor in the shader. `rotor` carries
 * the model's (cone, tilt, overhang, hub height), and `color` its colour, so
 * that turbines of different models can be drawn as one object.
 */
export function createTurbineGeometry(
  model: TurbineModel,
  bladesOnly = false,
  coarse = false
) {
  const parts: [BufferGeometry, number, number][] = [];

  if (!bladesOnly) {
    const nacelle = createNacelleGeometry(model, coarse);
    nacelle.translate(0, towerTop(model), 0);
    parts.push(
      [createTowerGeometry(model, coarse), TOWER, model.towerBaseRadius * 2],
      [nacelle, NACELLE, 1]
    );
  }

  const blade = createBladeGeometry(model, coarse ? 6 : 20);

  for (let b = 0; b < 3; b++)
    parts.push([blade, BLADE + b, typicalChord(model)]);

  const count = (g: BufferGeometry) => g.getAttribute("position").count;
  const vertices = parts.reduce((sum, [g]) => sum + count(g), 0);

  const indices = parts.reduce(
    (sum, [g]) => sum + (g.index ? g.index.count : count(g)),
    0
  );

  const position = new Float32Array(vertices * 3);
  const normal = new Float32Array(vertices * 3);
  const part = new Float32Array(vertices * 2);
  const index = new Uint32Array(indices);
  let v = 0;
  let i = 0;

  for (const [g, code, width] of parts) {
    const n = count(g);
    position.set(g.getAttribute("position").array, v * 3);
    normal.set(g.getAttribute("normal").array, v * 3);

    for (let k = 0; k < n; k++) part.set([code, width], (v + k) * 2);

    if (g.index) {
      for (const at of g.index.array) index[i++] = at + v;
    } else {
      for (let k = 0; k < n; k++) index[i++] = k + v;
    }

    v += n;
  }

  for (const [g] of parts) g.dispose();

  const rotor = new Float32Array(vertices * 4);
  const color = new Float32Array(vertices * 3);
  const { r, g, b } = new Color(model.colour);

  for (let k = 0; k < vertices; k++) {
    rotor.set([model.cone, model.tilt, model.overhang, model.hubHeight], k * 4);
    color.set([r, g, b], k * 3);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(position, 3));
  geometry.setAttribute("normal", new BufferAttribute(normal, 3));
  geometry.setAttribute("part", new BufferAttribute(part, 2));
  geometry.setAttribute("rotor", new BufferAttribute(rotor, 4));
  geometry.setAttribute("color", new BufferAttribute(color, 3));
  geometry.setIndex(new BufferAttribute(index, 1));

  return geometry;
}
