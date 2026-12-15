import { useCallback, useMemo } from "react";
import type { TileIndex } from "../terrain/manifest";
import { createLakesGeometry, type LakesFile } from "./geometry";
import { useWaterFile, useWaterMesh, type WaterLook } from "./water";

const LAKES_URL = process.env.NEXT_PUBLIC_LAKES_URL ?? "/lakes";

/**
 * A reservoir's dark, peaty and still, darker than the sea's shallows, and
 * down in a valley.
 */
const LOOK: WaterLook = { reflectance: 0.012, banks: 0.2 };
const POND: WaterLook = { reflectance: 0.055, banks: 0.45, pond: true };

/**
 * Lakes, reservoirs and ponds (scripts/lakes), each a flat sheet at its
 * water's level: the sea's drawn at sea level only, so Zealandia's
 * reservoirs and the like were bare ground.
 */
export function Lakes({ index }: { index: TileIndex }) {
  const build = useCallback(
    // lakes.json is built by scripts/lakes/build_lakes.py as a
    // LakesFile, and deployed with the app.
    (file: LakesFile) => createLakesGeometry(file, index.manifest.origin),
    [index]
  );

  const file = useWaterFile<LakesFile>(`${LAKES_URL}/lakes.json`);

  const [lakes, lagoon] = useMemo(() => {
    const pool = file?.lakes.find((lake) => lake.name === "Te Papa Lagoon");

    if (!file || !pool) return [file, null];

    return [
      { ...file, lakes: file.lakes.filter((lake) => lake !== pool) },
      { ...file, lakes: [pool] },
    ];
  }, [file]);

  const mesh = useWaterMesh(lakes, build, LOOK);
  const pond = useWaterMesh(lagoon, build, POND);

  return (
    <>
      {mesh && <primitive object={mesh} name="lakes" />}
      {pond && <primitive object={pond} name="Te Papa Lagoon" />}
    </>
  );
}
