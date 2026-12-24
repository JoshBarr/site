import { VISIBILITY_PRIORITY } from "../frameOrder";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { Group, Mesh, Vector3 } from "three/webgpu";
import { switchedOff } from "../stats";
import { holdStill } from "../still";
import { TileIndex } from "../terrain/manifest";

import { Bores } from "../tunnels/Tunnels";
import { Watch } from "./crossingWatch";
import { Crossings } from "./Crossings";
import { precompileHidden } from "../pipelines";
import { trackSample } from "./geometry";
import { RAIL_URL, RailNetwork } from "./network";
import { createTrackMaterial } from "./trackMaterial";
import { Wires } from "../power/Wires";
import { boxOf, fetchPack, type Models } from "../assets/modelPack";
import { PreparedModels, useModels } from "../assets/PreparedModels";
import type { WireCell } from "../power/wireInstances";
import { track } from "../loading";
import type { RailData, TrackPage } from "./prepared";
import { Trains } from "./Trains";

/**
 * Track is drawn this near the camera, m, and dropped once twice as far:
 * beyond, a bed 4 m wide is under a pixel.
 */
const TRACK_RANGE = 6000;

const cameraPosition = new Vector3();

/** Keep the cable line's few chunks with its cars. Main line track streams
 * in spatial pages, nearest first, with the same per-mesh visibility range. */
export function Tracks({
  pages,
  local,
}: {
  pages?: TrackPage[];
  local?: Models<{ tracks: number }>;
}) {
  const camera = useThree((state) => state.camera);

  const { group, material, sample, tiles, fixed } = useMemo(() => {
    const group = new Group();
    const material = createTrackMaterial();
    const sample = new Mesh(trackSample(), material);
    sample.receiveShadow = true;
    sample.visible = false;
    precompileHidden(sample);
    group.add(sample);

    const fixed = local
      ? trackMeshes(local, local.metadata.tracks, material)
      : [];

    for (const mesh of fixed) group.add(mesh);
    holdStill(group);

    interface Tile {
      page: TrackPage;
      box: ReturnType<typeof boxOf>;
      meshes: Mesh[];
      pending: AbortController | null;
      retry: number;
    }

    const tiles = (pages ?? []).map((page): Tile => ({
      page,
      box: boxOf(page.bounds),
      meshes: [],
      pending: null,
      retry: 0,
    }));

    return { group, material, sample, tiles, fixed };
  }, [pages, local]);

  useEffect(
    () => () => {
      for (const tile of tiles) {
        tile.pending?.abort();
        tile.pending = null;

        for (const mesh of tile.meshes) mesh.geometry.dispose();
        tile.meshes = [];
      }

      for (const mesh of fixed) mesh.geometry.dispose();
      sample.geometry.dispose();
      material.dispose();
    },
    [fixed, tiles, material, sample]
  );

  useFrame(() => {
    cameraPosition.setFromMatrixPosition(camera.matrixWorld);

    const show = (mesh: Mesh) => {
      mesh.visible =
        mesh.geometry.boundingBox!.distanceToPoint(cameraPosition) <
        TRACK_RANGE;
    };

    fixed.forEach(show);
    let nearest = TRACK_RANGE;
    let next: (typeof tiles)[number] | undefined;
    let active = 0;

    for (const tile of tiles) {
      const distance = tile.box.distanceToPoint(cameraPosition);

      if (distance > TRACK_RANGE * 2) {
        tile.pending?.abort();
        tile.pending = null;

        for (const mesh of tile.meshes) {
          group.remove(mesh);
          mesh.geometry.dispose();
        }

        tile.meshes.length = 0;
      } else if (tile.pending) active++;
      else if (tile.meshes.length) tile.meshes.forEach(show);
      else if (distance < nearest && performance.now() >= tile.retry) {
        nearest = distance;
        next = tile;
      }
    }

    if (!next || active >= 4) return;
    const tile = next;
    const { key, revision, chunks } = tile.page;
    const request = new AbortController();
    tile.pending = request;
    track(
      fetchPack(
        RAIL_URL + "/track/" + key + ".bin?v=" + revision,
        request.signal
      )
    )
      .then((pack) => {
        if (request.signal.aborted) return;
        tile.meshes = trackMeshes(pack, chunks, material);

        for (const mesh of tile.meshes) {
          mesh.visible = false;
          group.add(mesh);
        }
      })
      .catch((error) => {
        if (request.signal.aborted) return;
        tile.retry = performance.now() + 30000;
        console.error("[rail track]", error);
      })
      .finally(() => {
        if (tile.pending === request) tile.pending = null;
      });
  }, VISIBILITY_PRIORITY);

  return <primitive object={group} name="railway track" />;
}

function trackMeshes(
  models: Models<unknown>,
  count: number,
  material: ReturnType<typeof createTrackMaterial>
) {
  return Array.from({ length: count }, (_, i) => {
    const mesh = new Mesh(models.geometry("track" + i), material);
    mesh.receiveShadow = true;

    return holdStill(mesh);
  });
}

/** `?crossings=down` holds every level crossing down, for looking at them. */
const crossingsDown = () =>
  new URLSearchParams(location.search).get("crossings") === "down";

/**
 * The railway: its track near the camera, its tunnels, Metlink's trains
 * running live wherever they are on the map, and the level crossings
 * flashing for them.
 * `lights` (0..1), how far through lighting-up, lights the trains for night.
 */
export function Railway({
  index,
  lights = 0,
}: {
  index: TileIndex;
  lights?: number;
}) {
  const models = useModels<RailData>(RAIL_URL + "/railway.bin");

  const network = useMemo(
    () => models && new RailNetwork(models.metadata.network),
    [models]
  );

  const watch = useMemo(
    () =>
      models && !switchedOff("crossings")
        ? new Watch(models.metadata.crossings, crossingsDown())
        : null,
    [models]
  );

  if (!models || !network) return null;
  const { pages, stations } = models.metadata;

  return (
    <>
      <Tracks pages={pages} />
      {!switchedOff("overhead") && (
        <PreparedModels<WireCell[]> url={RAIL_URL + "/overhead.bin"}>
          {(pack) => <Wires models={pack} />}
        </PreparedModels>
      )}
      {!switchedOff("tunnels") && <Bores models={models} name="rail tunnels" />}
      <Trains
        index={index}
        network={network}
        stations={stations}
        lights={lights}
        watch={watch}
      />
      {watch && <Crossings models={models} watch={watch} />}
    </>
  );
}
