import { SURVEY } from "../../../city/streets";
import { StreetSurvey, type StreetSurveyIndex } from "./survey";
import { fetchRoadPack } from "./roadPack";
import { type Models } from "../assets/modelPack";
import {
  Box3,
  Group,
  Mesh,
  Material,
  BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
  Frustum,
  Sphere,
  Vector3,
} from "three/webgpu";
import { NEAR_SHADOW_LAYER } from "../environment";
import { VERTICAL_SCALE } from "../terrain/scale";

import { controlMaterial } from "./controls";

import type { RampMerge } from "./merges";
import { StreetQueue } from "./streetQueue";
import {
  DECK_DEPTH,
  pavement,
  canSpanKerbs,
  STREET_MARGIN,
  STREET_TOP,
} from "./pavement";
import { Asphalt } from "./surface";
import { holdStill } from "../still";
import { vehicles, passengerModel } from "./vehicles";

interface Track {
  count: number;
  phase: number;
  period: number;
  interval?: number;
  begin?: number;
  finish?: number;
  gates?: number[];
  // Decimetres east and south, centimetres high, milliseconds, braking.
  points: number[];
}

export interface StreetFile {
  roads: {
    id?: number;
    counts?: number[];
    deck?: boolean;
    pilotWalks?: boolean;
    surveyDeck?: boolean;
    piers?: number[];
    fill?: number[];
    /** Rows with no parapet along an edge: 1 the first, 2 the last, 3 both. */
    open?: number[];
    paint: boolean;
    /** There's a kerb along it, so no line at the edge. */
    kerbed?: boolean;
    lanes?: number;
    rows: number[];
  }[];
  controls?: number[][];
  corners: number[][];
  tracks: Track[];
}

/** A bridge's parapets, m. */
const PARAPET = 0.8;

/** A road's end is walled across where it's this far off the ground, m. */
const END_WALL = 1 * VERTICAL_SCALE;

const height = (v: number) => v * 0.01 * VERTICAL_SCALE + STREET_TOP;

export function buildStreets(
  { roads, corners, tracks }: StreetFile,
  lod = false
) {
  const fine: number[] = [],
    coarse: number[] = [];

  const positions: number[] = [],
    marks: number[] = [],
    indices: number[] = [];

  for (const {
    counts,
    deck,
    pilotWalks,
    surveyDeck,
    piers,
    fill,
    open,
    paint,
    kerbed,
    lanes: full = 2,
    rows,
  } of roads) {
    // Off the asphalt, a line at the edge isn't drawn.
    const margin = kerbed ? -STREET_MARGIN : STREET_MARGIN;

    // The survey supplies the complete elevated surface at some crossings.
    // Keep the regional piers and shadow without drawing a second road.
    if (surveyDeck && !piers) continue;

    // Two kerbs, a centreline, distance along the way and line coverage.
    for (let i = 0; i < rows.length; i += 9) {
      const x = rows[i] / 10,
        z = rows[i + 1] / 10,
        dx = rows[i + 2] / 10,
        dz = rows[i + 3] / 10;

      const lanes = counts?.[i / 9] ?? full;
      const n = positions.length / 3;
      positions.push(
        x - dx,
        height(rows[i + 4]),
        z - dz,
        x,
        height(rows[i + 5]),
        z,
        x + dx,
        height(rows[i + 6]),
        z + dz
      );

      for (let k = 0; k < 3; k++)
        marks.push(
          paint ? (k * lanes) / 2 + (k - 1) * margin : 0.5,
          rows[i + 7] / 10,
          lanes,
          paint ? rows[i + 8] - 1 : -1
        );

      if (i && !surveyDeck) {
        const faces = pavement(rows, i);

        const simplify = lod && !deck && canSpanKerbs(rows, i, faces);

        const target = simplify ? fine : indices;

        for (const vertex of faces) target.push(n - 3 + vertex);

        if (simplify) coarse.push(n - 3, n, n - 1, n - 1, n, n + 2);
      }
    }

    // Close exposed shoulders down to the sampled ground. Duplicate
    // vertices so the vertical faces never darken the road normals.
    const first = positions.length / 3 - rows.length / 3;

    if (fill) {
      const depth = new Map<number, number>();

      for (let i = 0; i < fill.length; i += 2)
        depth.set(fill[i], fill[i + 1] * 0.1 * VERTICAL_SCALE);

      for (let i = 1; i < rows.length / 9; i++) {
        if (!depth.has(i - 1) && !depth.has(i)) continue;

        for (const side of [0, 2]) {
          const n = positions.length / 3;

          for (const k of [i - 1, i]) {
            const j = 3 * (first + 3 * k + side);

            for (const h of [0, depth.get(k) ?? 0.5]) {
              positions.push(
                positions[j],
                positions[j + 1] - h,
                positions[j + 2]
              );
              marks.push(0.5, 0, 1, -1);
            }
          }

          if (side === 0) indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
          else indices.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
        }
      }

      // Where a high approach stops at a bridge, close it across, or its
      // hollow inside shows from under the deck.
      for (const k of new Set([0, rows.length / 9 - 1])) {
        const h = depth.get(k) ?? 0;

        if (h < END_WALL) continue;
        const n = positions.length / 3;

        for (const side of [0, 2]) {
          const j = 3 * (first + 3 * k + side);

          for (const y of [0, h]) {
            positions.push(
              positions[j],
              positions[j + 1] - y,
              positions[j + 2]
            );
            marks.push(0.5, 0, 1, -1);
          }
        }

        if (k) indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
        else indices.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
      }
    }

    // Transverse concrete piers, founded below bare earth. Keep
    // each face separate so normals stay flat and don't affect the seal.
    if (piers)
      for (let j = 0; j < piers.length; j += 2) {
        const i = piers[j] * 9;

        const x = rows[i] / 10,
          z = rows[i + 1] / 10;

        const u = rows[i + 2] / 10,
          v = rows[i + 3] / 10;

        const along = 0.8 / Math.hypot(u, v);
        const bottom = piers[j + 1] * 0.01 * VERTICAL_SCALE;
        const top = height(rows[i + 5]) - DECK_DEPTH + 0.3;

        const ring = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ];

        for (let k = 0; k < 4; k++) {
          const n = positions.length / 3;

          for (const corner of [k, (k + 1) % 4]) {
            const [a, b] = ring[corner];

            for (const y of [bottom, top]) {
              positions.push(
                x + a * 0.6 * u - b * along * v,
                y,
                z + a * 0.6 * v + b * along * u
              );
              marks.push(0.5, 0, 1, -2);
            }
          }

          indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
        }
      }

    if (surveyDeck) continue;

    // Fascias and underside where the council mesh stops short.
    // Keep the edge low where a ramp joins another carriageway.
    // The study bakes the parapets on the outer edges of the footpaths.
    const bare = new Map<number, number>();

    for (let i = 0; i < (open?.length ?? 0); i += 2)
      bare.set(open![i], open![i + 1]);

    /** How high the parapet is at a row's first level, or its last. */
    const parapet = (i: number, level: number) =>
      !pilotWalks && rows[i + 8] && !((bare.get(i / 9) ?? 0) & (level ? 2 : 1))
        ? PARAPET
        : 0;

    if (deck && !pilotWalks) {
      for (let i = 0; i < rows.length; i += 9) {
        const n = positions.length / 3;

        for (const k of [0, 2]) {
          const j = 3 * (first + i / 3 + k);

          for (const y of [0, parapet(i, k)]) {
            positions.push(
              positions[j],
              positions[j + 1] + y,
              positions[j + 2]
            );
            marks.push(0.5, 0, 1, -2);
          }
        }

        if (i)
          indices.push(
            n - 4,
            n - 3,
            n,
            n - 3,
            n + 1,
            n,
            n - 2,
            n + 2,
            n - 1,
            n - 1,
            n + 2,
            n + 3
          );
      }
    }

    if (deck) {
      for (let i = 0; i < rows.length; i += 9) {
        const n = positions.length / 3;

        for (const k of [0, 2]) {
          const j = 3 * (first + i / 3 + k);

          for (const y of [parapet(i, k), -DECK_DEPTH]) {
            positions.push(
              positions[j],
              positions[j + 1] + y,
              positions[j + 2]
            );
            marks.push(0.5, 0, 1, -2);
          }
        }

        if (i)
          indices.push(
            n - 4,
            n - 3,
            n,
            n - 3,
            n + 1,
            n,
            n - 2,
            n + 2,
            n - 1,
            n - 1,
            n + 2,
            n + 3,
            n - 3,
            n - 1,
            n + 1,
            n + 1,
            n - 1,
            n + 3
          );
      }
    }
  }

  for (const fan of corners) {
    const base = positions.length / 3;

    for (let i = 0; i < fan.length; i += 3) {
      positions.push(fan[i] / 10, height(fan[i + 2]), fan[i + 1] / 10);
      marks.push(0.5, 0, 2, -1);
      const n = base + i / 3;

      if (i >= 6) indices.push(base, n, n - 1);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("mark", new Float32BufferAttribute(marks, 4));
  // [fine strips | common faces | coarse strips] gives both views one
  // draw each, with shared buffers, normals, junctions and retaining walls.
  const nearCount = fine.length + indices.length;
  // Compute normals on just the near prefix of the final index buffer.
  const Index = positions.length / 3 > 65535 ? Uint32Array : Uint16Array;
  const index = new Index(nearCount + coarse.length);
  index.set(fine);
  index.set(indices, fine.length);
  index.set(coarse, nearCount);
  geometry.setIndex(new BufferAttribute(index.subarray(0, nearCount), 1));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  if (fine.length) {
    geometry.setIndex(new BufferAttribute(index, 1));
    geometry.setDrawRange(0, nearCount);
  }

  return { geometry, drivers: tracks, nearCount, farStart: fine.length };
}

const bounds = new Sphere(new Vector3(), 6);

interface BufferValues {
  length: number;
  [index: number]: number;
}

// A route may cross tiles while stopped behind a bus. Keep the wheel
// phase with the departure, even when it changes tile or instance slot.
interface Odometer {
  x: number;
  y: number;
  z: number;
  metres: number;
}

export class StreetOdometers {
  private last = new Map<number, Odometer>();
  private current = new Map<number, Odometer>();

  constructor(private travel: Float32Array) {}

  begin() {
    const spare = this.last;
    this.last = this.current;
    this.current = spare;
    this.current.clear();
  }

  record(slot: number, key: number, x: number, y: number, z: number) {
    const entry = this.last.get(key) ?? { x, y, z, metres: 0 };

    const dx = x - entry.x,
      dy = y - entry.y,
      dz = z - entry.z;

    entry.metres += Math.sqrt(dx * dx + dy * dy + dz * dz);
    entry.x = x;
    entry.y = y;
    entry.z = z;
    this.current.set(key, entry);
    this.travel[slot] = entry.metres;
  }
}

/** How a chassis sits on its wheels: its height, and its tilts. */
const stance = { base: 0, pitch: 0, roll: 0 };

/** The road under a point `along` and `across` a car at x, y, z facing s, c. */
const under = (
  surface: Asphalt,
  x: number,
  y: number,
  z: number,
  s: number,
  c: number,
  slope: number,
  along: number,
  across: number
) =>
  surface.height(
    x + s * along + c * across,
    z + c * along - s * across,
    y + slope * along
  );

/**
 * Stands a car on the road by its four wheels, into `stance`. Apart from
 * placeCars: a closure over its loop's variables puts them all on the heap
 * for every car, near enough to need this or not.
 */
function stand(
  surface: Asphalt,
  x: number,
  y: number,
  z: number,
  dx: number,
  dz: number,
  slope: number,
  width: number,
  rear: number,
  front: number
) {
  const d = Math.sqrt(dx * dx + dz * dz) || 1,
    s = dx / d,
    c = dz / d,
    h = width * 0.44;

  const rl = under(surface, x, y, z, s, c, slope, rear, -h),
    rr = under(surface, x, y, z, s, c, slope, rear, h),
    fl = under(surface, x, y, z, s, c, slope, front, -h),
    fr = under(surface, x, y, z, s, c, slope, front, h);

  const pitch = (fl + fr - rl - rr) / (2 * (front - rear));
  stance.pitch = pitch;
  stance.roll = (rr + fr - rl - fl) / (4 * h);
  // A rigid chassis on a twisted strip rests on its higher diagonal.
  stance.base =
    Math.max(
      (rl + fr) / 2 - (pitch * (front + rear)) / 2,
      (rr + fl) / 2 - (pitch * (front + rear)) / 2,
      under(surface, x, y, z, s, c, slope, 0, 0) - 0.08
    ) + 0.013;
}

export function placeCars(
  tracks: Track[],
  seconds: number,
  eye: Vector3,
  view: Frustum,
  place: BufferValues,
  shape: BufferValues,
  glow: BufferValues,
  grade: BufferValues,
  lights: number,
  offset = 0,
  models?: Uint8Array,
  bank?: Float32Array,
  surface?: Asphalt,
  queue?: StreetQueue,
  odometers?: StreetOdometers,
  opacity?: Float32Array
) {
  let n = offset;

  for (const {
    points: p,
    count,
    phase,
    period,
    interval,
    gates,
    begin = 0,
    finish = period,
  } of tracks) {
    const last = p.length - 5;
    // Pick just the evenly spaced departures currently on this section.
    // Half-open intervals give each shared endpoint to one tile.
    const step = interval ?? period / count;

    const now =
      seconds * 1000 + (interval ? -phase * interval : phase * period);

    const first = Math.ceil((p[3] - now) / step);

    for (
      let k = first;
      k * step + now < p[last + 3] + (queue?.lookback ?? 0);
      k++
    ) {
      if (n >= place.length / 4) return n;
      const nominal = k * step + now;

      // Retire a blocked departure after a minute beyond its original
      // journey, even if a parked bus never gets another fix.
      if (nominal >= period + 60000) continue;
      // phase is the same random fraction in every tile of this route.
      const key = phase + k;
      const ms = queue?.time(key, nominal, gates) ?? nominal;

      if (ms < p[3] || ms >= p[last + 3]) continue;

      let lo = 0,
        hi = last / 5;

      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;

        if (p[mid * 5 + 3] < ms) lo = mid;
        else hi = mid;
      }

      const a = lo * 5,
        b = hi * 5;

      const t = (ms - p[a + 3]) / (p[b + 3] - p[a + 3]);

      let dx = p[b] - p[a],
        dz = p[b + 1] - p[a + 1];

      const x = (p[a] + dx * t) / 10,
        z = (p[a + 1] + dz * t) / 10;

      const y = height(p[a + 2] + (p[b + 2] - p[a + 2]) * t);
      bounds.center.set(x, y, z);

      const distance2 = eye.distanceToSquared(bounds.center);

      // A dipped beam can reach the view before its bumper does.
      bounds.radius = lights > 0 && distance2 < 150 ** 2 ? 40 : 6;

      if (distance2 > RANGE ** 2 || !view.intersectsSphere(bounds)) continue;

      const fade = Math.max(
        0,
        Math.min(
          1,
          (ms - begin) / 1200,
          (finish - ms) / 1200,
          (period + 60000 - nominal) / 1200,
          distance2 < (RANGE - 200) ** 2
            ? 1
            : (RANGE - Math.sqrt(distance2)) / 200
        )
      );

      // k may change sign as the clock loops. Keep both choices stable
      // through time, tile changes, and reordering by the frustum.
      const id = ((k % count) + count) % count;
      const model = passengerModel((phase * 173 + id * 0.381966) % 1);
      const { length, width, height: roof, axles } = vehicles[model];

      if (models) models[n] = model;
      place[4 * n] = x;
      place[4 * n + 2] = z;

      const slope =
        (height(p[b + 2]) - height(p[a + 2])) /
        Math.max(0.5, Math.sqrt(dx * dx + dz * dz) / 10);

      // During a stop the two positions coincide. Face down the incoming lane.
      if (!dx && !dz) {
        const prev = a >= 5 ? a - 5 : a,
          next = b + 5 <= last ? b + 5 : b;

        dx = p[next] - p[prev];
        dz = p[next + 1] - p[prev + 1];
      }

      const heading = Math.atan2(dx, dz);

      if (
        queue &&
        !queue.follow(key, nominal, ms, x, y, z, heading, length, width)
      )
        continue;

      // Only nearby vehicles can show spokes.
      if (odometers && distance2 < 250 ** 2) odometers.record(n, key, x, y, z);
      place[4 * n + 3] = heading;

      let base = y,
        pitch = slope,
        roll = 0;

      // At distance the baked centreline already gives us elevation and
      // grade. Blend out the five triangle lookups before they go subpixel.
      if (surface && distance2 < 250 ** 2) {
        stand(surface, x, y, z, dx, dz, slope, width, axles[0], axles[1]);
        ({ base, pitch, roll } = stance);

        if (distance2 > 180 ** 2) {
          const weight = (250 - Math.sqrt(distance2)) / 70;
          base = y + (base - y) * weight;
          pitch = slope + (pitch - slope) * weight;
          roll *= weight;
        }
      }

      place[4 * n + 1] = base;
      grade[n] = Math.max(-0.45, Math.min(0.45, pitch));

      if (bank) bank[n] = Math.max(-0.32, Math.min(0.32, roll));

      if (opacity) opacity[n] = fade;
      shape[4 * n] = length;
      shape[4 * n + 1] = width;
      shape[4 * n + 2] = roof;
      shape[4 * n + 3] = 0.18 + ((phase + id * 0.618) % 1) * 0.76;
      glow[3 * n] = lights * fade;
      glow[3 * n + 1] =
        (lights * 0.45 + (queue?.brake ? 1 : p[b + 4]) * 0.75) * fade;
      glow[3 * n + 2] = 60;
      n++;
    }
  }

  return n;
}

const RANGE = 2000;

export { RANGE as STREET_RANGE };

const SIGN_RANGE = 640;

export const ROOT =
  (process.env.NEXT_PUBLIC_ROADS_URL ?? "/roads") + "/streets";

export interface StreetData {
  drivers: Track[];
  nearCount: number;
  farStart: number;
  road: import("./surface").SurfaceIndex;
  seal?: import("./surface").SurfaceIndex;
  /** How many of the seal's triangles are road: its islands come after. */
  sealFaces?: number;
  shadow: boolean;
  controls: boolean;
}

export interface HighwayData {
  chunks: {
    key: string;
    bounds: import("../assets/modelPack").Bounds;
    ground: boolean;
    decks: boolean;
  }[];
  ramp: import("./surface").SurfaceIndex;
}

interface Tile {
  seal?: Mesh;
  box: Box3;
  key: string;
  pending?: AbortController;
  retry?: number;
  mesh?: Mesh;
  nearCount?: number;
  farStart?: number;
  signs?: Mesh;
  shadow?: Mesh;
  drivers?: Track[];
}

export interface StreetManifest {
  survey?: StreetSurveyIndex;
  merges?: RampMerge[];
  size: number;
  tiles: [number, number, number, number][];
}

export async function loadStreetManifest(
  signal: AbortSignal
): Promise<StreetManifest> {
  const response = await fetch(SURVEY + "/manifest.json", { signal });

  if (!response.ok) throw Error("Street manifest: " + response.status);

  return response.json();
}

// Fetch one new tile per frame, nearest first. Keep a margin for camera
// movement. Terrain's kerb field remains visible while tiles arrive.
export class StreetTiles {
  readonly group = new Group();
  readonly surface = new Asphalt();
  readonly queue = new StreetQueue();
  private signs = controlMaterial();
  private tiles: Tile[] = [];
  private margin = new Box3();
  private survey?: StreetSurvey;
  constructor(
    private material: Material,
    { tiles, size, survey }: StreetManifest,
    highway: Models<HighwayData>
  ) {
    this.surface.add(highway.geometry("ramp"), highway.metadata.ramp);

    if (survey) {
      // The optional binary pages sit alongside the selected manifest.
      this.survey = new StreetSurvey(SURVEY, survey);
      this.group.add(this.survey.group);
    }

    holdStill(this.group);

    this.tiles = tiles.map(([x, z, min, max]) => ({
      key: x + "_" + z,
      // Include the last sample across a boundary plus the half-width.
      box: new Box3(
        new Vector3(x * size - 16, min * VERTICAL_SCALE - 1, z * size - 16),
        new Vector3(
          (x + 1) * size + 16,
          max * VERTICAL_SCALE + 1,
          (z + 1) * size + 16
        )
      ),
    }));
  }

  private async request(tile: Tile) {
    const controller = new AbortController();
    tile.pending = controller;

    try {
      const path = ROOT + "/prepared/" + tile.key + ".bin";
      const models = await fetchRoadPack<StreetData>(path, controller.signal);

      if (controller.signal.aborted) return;

      const { nearCount, farStart, drivers, road, seal, shadow, controls } =
        models.metadata;

      const geometry = models.geometry("road");
      geometry.setDrawRange(0, nearCount);
      this.surface.add(geometry, road);
      tile.mesh = new Mesh(geometry, this.material);
      tile.drivers = drivers;
      tile.nearCount = nearCount;
      tile.farStart = farStart;

      if (seal && this.survey) {
        tile.seal = new Mesh(models.geometry("seal"), this.survey.seal);
        tile.seal.receiveShadow = true;
        this.surface.add(tile.seal.geometry, seal);
        tile.mesh.add(tile.seal);
      }

      if (shadow)
        tile.shadow = new Mesh(models.geometry("shadow"), this.material);

      if (controls) {
        tile.signs = new Mesh(models.geometry("controls"), this.signs.material);
        tile.signs.receiveShadow = true;
        tile.signs.visible = false;
        tile.mesh.add(tile.signs);
      }

      tile.mesh.receiveShadow = true;
      tile.mesh.visible = false;
      this.group.add(holdStill(tile.mesh));

      if (tile.shadow) {
        tile.shadow.layers.set(NEAR_SHADOW_LAYER);
        tile.shadow.castShadow = true;
        this.group.add(holdStill(tile.shadow));
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        tile.retry = performance.now() + 30000;
        console.error(error);
      }
    } finally {
      if (tile.pending === controller) tile.pending = undefined;
    }
  }

  /** Read-only sample for the waterfront query, including unloaded pages. */
  inspect(cell: Box3) {
    return this.tiles.filter((tile) => cell.intersectsBox(tile.box));
  }

  private drop(tile: Tile) {
    tile.pending?.abort();

    if (tile.mesh) {
      if (tile.shadow) {
        this.group.remove(tile.shadow);
        tile.shadow.geometry.dispose();
        tile.shadow = undefined;
      }

      this.group.remove(tile.mesh);
      tile.seal?.geometry.dispose();
      tile.seal = undefined;
      tile.mesh.geometry.dispose();
      tile.signs?.geometry.dispose();
      tile.signs = undefined;
      tile.mesh = undefined;
      tile.drivers = undefined;
    }
  }

  update(
    eye: Vector3,
    view: Frustum,
    shadow: Frustum,
    seconds: number,
    draw: (drivers: Track[]) => void
  ) {
    this.signs.clock.value = seconds % 30;
    this.survey?.update(eye, view);
    let next: Tile | undefined;

    let nearest = Infinity,
      pending = 0;

    for (const tile of this.tiles) {
      const distance = tile.box.distanceToPoint(eye);

      if (distance > RANGE + 950) {
        if (tile.mesh || tile.pending) this.drop(tile);
        continue;
      }

      const visible = distance < RANGE && view.intersectsBox(tile.box);

      if (tile.mesh) {
        tile.mesh.visible = visible;

        if (visible && tile.farStart) {
          const geometry = tile.mesh.geometry;

          if (distance >= 450)
            geometry.setDrawRange(
              tile.farStart,
              geometry.index!.count - tile.farStart
            );
          else geometry.setDrawRange(0, tile.nearCount!);
        }

        if (tile.signs) tile.signs.visible = distance < SIGN_RANGE;

        if (visible && tile.drivers) draw(tile.drivers);
      } else if (tile.pending) pending++;
      else if (
        distance < RANGE + 250 &&
        (!tile.retry || performance.now() > tile.retry)
      ) {
        // Prefetch around turns and across the view edge. Distant tiles
        // behind the camera matter only if a deck can cast into the scene.
        if (
          !visible &&
          distance > SIGN_RANGE + 200 &&
          !shadow.intersectsBox(tile.box) &&
          !view.intersectsBox(this.margin.copy(tile.box).expandByScalar(150))
        )
          continue;
        const score = distance + (visible ? 0 : RANGE);

        if (score < nearest) {
          nearest = score;
          next = tile;
        }
      }
    }

    if (next && pending < 3) void this.request(next);
  }

  dispose() {
    this.signs.material.dispose();
    this.survey?.dispose();

    for (const tile of this.tiles) this.drop(tile);
    this.tiles = [];
  }
}
