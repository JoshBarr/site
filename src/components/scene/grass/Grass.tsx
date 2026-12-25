import { useEffect, useMemo, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useModels } from "../assets/PreparedModels";
import { VISIBILITY_PRIORITY } from "../frameOrder";
import { isWebGPU, useRenderer } from "../renderer";
import { TERRAIN_URL } from "../terrain/manifest";
import type { SurfaceMaps } from "../terrain/surface";
import type { TileCache } from "../terrain/TileCache";
import { OPEN } from "./cover";
import { createField } from "./field";
import { standing } from "./standing";
import { BLADES, CARDS } from "./tufts";
import { Turf } from "./turf";
import { WaterCover } from "./water";

const DETAILS = process.env.NEXT_PUBLIC_DETAILS_URL ?? "/details";
const LAKES = process.env.NEXT_PUBLIC_LAKES_URL ?? "/lakes";
const RIVERS = process.env.NEXT_PUBLIC_RIVERS_URL ?? "/rivers";

/** Where there could be long grass (./cover.ts); anywhere, if that's not
 * to be had. */
function useCover(maps: SurfaceMaps) {
  const [survey, setSurvey] = useState<{
    at: (x: number, z: number) => number;
    turf?: Turf;
  } | null>(null);

  useEffect(() => {
    const worker = new Worker(new URL("./coverWorker.ts", import.meta.url));
    const { x: west, y: north, z: east, w: south } = maps.landcoverBounds.value;

    worker.onmessage = ({ data: { cover, width, height, turf } }) => {
      const at = (x: number, z: number) => {
        const column = Math.floor(((x - west) / east) * width);
        const row = Math.floor(((z - north) / south) * height);

        // Off the map the terrain's plain grass.
        return column < 0 || row < 0 || column >= width || row >= height
          ? OPEN
          : cover[row * width + column];
      };

      setSurvey({ at, turf: new Turf(turf) });
      worker.terminate();
    };

    worker.onerror = () => setSurvey({ at: () => OPEN });
    worker.postMessage({
      cover: new URL(`${TERRAIN_URL}/landcover.png`, location.href).href,
      turf: new URL(`${DETAILS}/turf.bin`, location.href).href,
    });

    return () => worker.terminate();
  }, [maps]);

  return survey;
}

/** Mown lawns and long grass near the camera. */
export function Grass({
  cache,
  maps,
}: {
  cache: TileCache;
  maps: SurfaceMaps;
}) {
  const renderer = useRenderer();
  const camera = useThree((state) => state.camera);
  const lakes = useModels<string[]>(LAKES + "/surfaces.bin");
  const rivers = useModels(RIVERS + "/surfaces.bin");

  const cover = useCover(maps);

  const fields = useMemo(() => {
    // Not until it's known where the water is, or it'd grow in it.
    if (!lakes || !rivers || !cover || !isWebGPU(renderer)) return null;
    const water = new WaterCover();

    for (const id of lakes.metadata) water.add(lakes.geometry(id));
    water.add(rivers.geometry("rivers"));

    return [BLADES, CARDS].map((level) =>
      createField(renderer, maps, cache, water, cover.at, level, cover.turf)
    );
  }, [renderer, maps, cache, lakes, rivers, cover]);

  useEffect(() => {
    if (!fields) return;

    return () => {
      standing.value = 0;

      for (const field of fields) field.dispose();
    };
  }, [fields]);

  useFrame(() => {
    if (cover?.turf)
      maps.turf?.update(cover.turf, camera.position.x, camera.position.z);

    if (!fields) return;

    for (const field of fields) field.update(camera);
    standing.value = fields[0].mesh.visible ? 1 : 0;
  }, VISIBILITY_PRIORITY);

  return (
    fields?.map(({ mesh }) => <primitive key={mesh.name} object={mesh} />) ??
    null
  );
}
