import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import {
  DoubleSide,
  Mesh,
  MeshStandardNodeMaterial,
  Vector3,
} from "three/webgpu";
import { attribute } from "three/tsl";
import { seaLevel } from "../environment";
import { castsNearShadow } from "../landmarks/nearShadow";
import { obstructionLights, pixelAngle } from "../landmarks/common";
import { nztmToWorld, type TileIndex } from "../terrain/manifest";
import { keepShrubsOff } from "../trees/Shrubs";
import { WATERFRONT_ORIGIN } from "./wharfPlan";
import {
  createCanopy,
  createWaterfront,
  createTePapaDeck,
  createTePapaStairs,
} from "./waterfrontGeometry";

export function Waterfront({ index }: { index: TileIndex }) {
  const { parts, material, canopy, deck, stairs, x, z } = useMemo(() => {
    const [x, z] = nztmToWorld(index.manifest, ...WATERFRONT_ORIGIN);
    const material = new MeshStandardNodeMaterial({ roughness: 0.86 });
    material.emissiveNode = attribute<"float">("lamp", "float").mul(
      obstructionLights
    );
    const parts = createWaterfront(material);

    for (const { mesh } of parts) castsNearShadow(mesh);

    const canopy = new Mesh(
      createCanopy(),
      new MeshStandardNodeMaterial({
        vertexColors: true,
        roughness: 0.95,
        side: DoubleSide,
      })
    );

    const deck = new Mesh(createTePapaDeck(), canopy.material);
    const stairs = createTePapaStairs(material);

    for (const mesh of [canopy, deck, stairs.mesh]) castsNearShadow(mesh);

    return { parts, material, canopy, deck, stairs, x, z };
  }, [index]);

  useEffect(
    () => () => {
      for (const { mesh } of parts) {
        mesh.dispose();
        mesh.geometry.dispose();
      }

      canopy.geometry.dispose();
      deck.geometry.dispose();
      stairs.mesh.dispose();
      stairs.mesh.geometry.dispose();
      canopy.material.dispose();
      material.dispose();
    },
    [parts, material, canopy, deck, stairs]
  );

  // Parked vehicles and fittings on the working piers read as low scrub.
  useEffect(() => {
    const clear = [
      // City to Sea deck and the paved approaches across Civic Square.
      [-76, -326, 13],
      [-95, -340, 12],
      [-108, -356, 15],
      [-130, -345, 15],
      [-160, -344, 22],
      [-187, -337, 19],
      [-209, -349, 15],
      [71, -386, 52],
      [63, -320, 26],
      [81, -437, 17],
      [91, -449, 11],
      [90, -465, 13],
      [116, -465, 18],
      // Te Papa Lagoon and its paved rim. Follow the bend around the
      // pavilion so the bush on the Bush City bank stays in place.
      [188, -483, 14],
      [211, -483, 13],
      [228, -473, 10],
      [241, -463, 9],
      [256, -445, 18],
      [244, -432, 10],
      [279, -438, 17],
      [292, -430, 12],
      [72, 49, 54],
      [-55, 93, 24],
      [177, 403, 45],
      [165, 474, 40],
      [284, 458, 48],
      [265, 536, 44],
      [254, 604, 37],
    ].map(([e, n, r]) => keepShrubsOff(x + e, z - n, r));

    return () => clear.forEach((release) => release());
  }, [x, z]);

  const eye = useMemo(() => new Vector3(), []);
  useFrame(({ camera }) => {
    eye.copy(camera.position);
    eye.x -= x;
    eye.z -= z;
    canopy.visible = eye.distanceTo(canopy.position) * pixelAngle.value < 4;
    deck.visible = eye.distanceTo(deck.position) * pixelAngle.value < 3;
    stairs.mesh.visible =
      eye.distanceTo(stairs.mesh.position) * pixelAngle.value < 0.65;
    stairs.setTide(seaLevel.value);

    for (const { mesh, near, far } of parts) {
      const metres =
        mesh.boundingSphere!.distanceToPoint(eye) * pixelAngle.value;

      mesh.visible = metres < 3;
      mesh.count = metres < 0.65 ? near : far;
    }
  });

  return (
    <group name="Wellington waterfront" position={[x, 0, z]}>
      <primitive object={canopy} />
      <primitive object={deck} />
      <primitive object={stairs.mesh} />
      {parts.map(({ mesh }) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </group>
  );
}
