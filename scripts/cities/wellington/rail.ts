import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  Box3,
  BufferGeometry,
  InstancedBufferAttribute,
  Vector3,
} from "three/webgpu";
import { encodePack } from "../../models/pack";
import {
  nztmToWorld,
  TileIndex,
} from "../../../src/components/scene/terrain/manifest";
import { RailNetwork } from "../../../src/components/scene/trains/network";
import {
  createTrackChunks,
  type TrackChunk,
} from "../../../src/components/scene/trains/geometry";
import type { Piers } from "../../../src/components/scene/trains/bridgeDeck";
import {
  createDeckGeometry,
  createMastGeometry,
  LAMP_HEIGHT,
  LAMP_OUT,
} from "../../../src/components/scene/trains/crossingGeometry";
import {
  placeCrossings,
  type Crossing,
} from "../../../src/components/scene/trains/crossingWatch";
import { wireInstances } from "../../../src/components/scene/power/wireInstances";
import { overhead } from "../../../src/components/scene/trains/overhead";
import {
  railBores,
  roadBores,
  type Bore,
} from "../../../src/components/scene/tunnels/bores";
import {
  createLinings,
  createPortals,
} from "../../../src/components/scene/tunnels/geometry";
import type {
  CableCarLine,
  CarWay,
} from "../../../src/components/scene/cablecar/line";
import type {
  RailData,
  TrackPage,
  CableData,
  PackedWay,
} from "../../../src/components/scene/trains/prepared";

type Shapes = Record<string, BufferGeometry>;

function crossingModels(crossings: Crossing[]) {
  const PATH_SCALE = 0.72;

  const masts = crossings.flatMap((crossing, index) =>
    crossing.masts.map((mast) => ({ mast, index, path: crossing.path }))
  );

  const places = new Float32Array(masts.length * 4);
  const facings = new Float32Array(masts.length * 4);

  masts.forEach(({ mast, index, path }, i) => {
    places.set([mast.x, mast.y, mast.z, index], i * 4);
    facings.set([...mast.facing, mast.arm, path ? PATH_SCALE : 1], i * 4);
  });

  const geometry = createMastGeometry();
  geometry.setAttribute("place", new InstancedBufferAttribute(places, 4));
  geometry.setAttribute("facing", new InstancedBufferAttribute(facings, 4));

  const lamps = crossings.flatMap((crossing, index) =>
    crossing.masts.flatMap(({ x, y, z, facing: [fx, fz] }) => {
      const size = crossing.path ? PATH_SCALE : 1;

      return [-1, 1].map((side, turn) => ({
        // Out along the mast's own x: (fz, -fx) in the world.
        at: [
          x + fz * side * LAMP_OUT * size,
          y + LAMP_HEIGHT * size,
          z - fx * side * LAMP_OUT * size,
          index,
        ],
        turn: turn * 0.5,
        size,
      }));
    })
  );

  const glow = new BufferGeometry();
  glow.setAttribute(
    "position",
    new InstancedBufferAttribute(
      new Float32Array(lamps.flatMap(({ at }) => at)),
      4
    )
  );
  glow.setAttribute(
    "kind",
    new InstancedBufferAttribute(
      new Float32Array(lamps.flatMap(({ turn, size }) => [turn, size])),
      2
    )
  );

  return { masts: geometry, decks: createDeckGeometry(crossings), glow };
}

function tunnels(bores: Bore[], shapes: Shapes) {
  const open = bores.filter((b) => b.openRoad);

  if (open.length) shapes.interior = createLinings(open);

  if (bores.length) shapes.lining = createLinings(bores);
  const portals = createPortals(bores);
  portals.forEach(({ geometry }, i) => {
    shapes["portal" + i] = geometry;
  });

  return { bores, portalCount: portals.length };
}

function packWay({ points, ...rest }: CarWay): PackedWay {
  return { ...rest, points: points.map((p) => p.toArray()) };
}

export function cableLine(line: CableCarLine, shapes: Shapes) {
  const chunks = createTrackChunks(line.network);
  chunks.forEach((chunk, i) => {
    shapes["track" + i] = chunk.build();
  });

  const data: CableData = {
    ...tunnels(
      railBores(line.network, { half: 2, height: 4.6, shortest: 5 }),
      shapes
    ),
    ways: [packWay(line.ways[0]), packWay(line.ways[1])],
    stops: line.stops,
    tracks: chunks.length,
  };

  return encodePack(shapes, data);
}

function trackPages(
  network: RailNetwork,
  files: Map<string, Buffer>,
  piers: Piers
) {
  // Batch neighbouring chunks for transfer. Keep each mesh's own culling bounds.
  const groups = new Map<string, TrackChunk[]>();

  for (const chunk of createTrackChunks(network, piers)) {
    const c = chunk.box.getCenter(new Vector3());
    const key = Math.floor(c.x / 3000) + "_" + Math.floor(c.z / 3000);

    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(chunk);
  }

  const pages: TrackPage[] = [];

  for (const [key, chunks] of groups) {
    const bounds = new Box3();
    const shapes: Shapes = {};
    chunks.forEach((chunk, i) => {
      const shape = chunk.build();
      shape.computeBoundingBox();
      bounds.union(shape.boundingBox!);
      shapes["track" + i] = shape;
    });
    const bytes = encodePack(shapes, null);

    const revision = createHash("sha256")
      .update(bytes)
      .digest("hex")
      .slice(0, 12);

    files.set("rail/track/" + key + ".bin", bytes);
    pages.push({
      key,
      revision,
      bounds: [bounds.min.toArray(), bounds.max.toArray()],
      chunks: chunks.length,
    });
  }

  return pages;
}

/** `piers` are its bridges' (../../trains/piers.mjs). */
export function prepareRail(index: TileIndex, piers: Piers) {
  const files = new Map<string, Buffer>();

  const read = (file: string) =>
    JSON.parse(readFileSync("public/" + file + ".json", "utf8"));

  const road: Shapes = {};
  const mouths = tunnels(roadBores(read("tunnels/tunnels"), index), road);
  files.set("tunnels/road.bin", encodePack(road, mouths));
  const network = new RailNetwork(read("rail/network"), index);

  const { stations }: { stations: [string, number, number][] } =
    read("rail/stations");

  const crossings = placeCrossings(read("rail/crossings"), index);
  const shapes: Shapes = crossingModels(crossings);

  const metadata: RailData = {
    ...tunnels(railBores(network), shapes),
    network: network.snapshot(),
    crossings,
    stations: stations.map(([, e, n]) => nztmToWorld(index.manifest, e, n)),
    pages: trackPages(network, files, piers),
  };

  files.set("rail/railway.bin", encodePack(shapes, metadata));
  const { geometry, cells } = wireInstances(overhead(network), true);
  files.set("rail/overhead.bin", encodePack({ wires: geometry }, cells));

  return files;
}
