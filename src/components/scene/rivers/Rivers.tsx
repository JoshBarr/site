import { useMemo } from "react";
import { useModels } from "../assets/PreparedModels";
import { useWaterMesh, type WaterLook } from "../lakes/water";
import { useCalmSea } from "../ocean/calm";

const RIVERS_URL = process.env.NEXT_PUBLIC_RIVERS_URL ?? "/rivers";

/**
 * Shallow over grey gravel, a little lighter than a lake, still dark enough
 * to read as water against the shingle beside it. Out on a valley's floor
 * the far bank's low, so the sky's in more of it than a lake's.
 */
const LOOK: WaterLook = {
  reflectance: 0.03,
  banks: 0.05,
  fades: true,
  flows: true,
};

export function Rivers({ sea }: { sea: boolean }) {
  const calm = useCalmSea();

  const look = useMemo(
    () => (!sea ? LOOK : calm ? { ...LOOK, sea: calm } : null),
    [sea, calm]
  );

  const file = useModels(RIVERS_URL + "/surfaces.bin");
  const mesh = useWaterMesh(file, "rivers", look);

  return mesh && <primitive object={mesh} name="rivers" />;
}
