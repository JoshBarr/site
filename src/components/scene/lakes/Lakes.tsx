import { useModels } from "../assets/PreparedModels";
import { useWaterMesh, type WaterLook } from "./water";

const LAKES_URL = process.env.NEXT_PUBLIC_LAKES_URL ?? "/lakes";

/**
 * A reservoir's dark, peaty and still, darker than the sea's shallows, and
 * down in a valley.
 */
const LOOK: WaterLook = { reflectance: 0.012, banks: 0.2 };
const POND: WaterLook = { reflectance: 0.055, banks: 0.45, pond: true };

export function Lakes() {
  const models = useModels<string[]>(LAKES_URL + "/surfaces.bin");

  const mesh = useWaterMesh(
    models?.metadata.includes("lakes") ? models : null,
    "lakes",
    LOOK
  );

  const pond = useWaterMesh(
    models?.metadata.includes("pond") ? models : null,
    "pond",
    POND
  );

  return (
    <>
      {mesh && <primitive object={mesh} name="lakes" />}
      {pond && <primitive object={pond} name="ponds" />}
    </>
  );
}
