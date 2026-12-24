import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, Mesh, MeshStandardNodeMaterial } from "three/webgpu";
import { attribute, vec3 } from "three/tsl";
import type { Models } from "../assets/modelPack";
import { seaLevel } from "../environment";
import { castsNearShadow } from "../landmarks/nearShadow";

function createMaterial() {
  const material = new MeshStandardNodeMaterial({ roughness: 0.9 });
  material.colorNode = vec3(attribute<"float">("tone", "float"));

  return material;
}

/** The marinas' pontoons, riding the tide, and their breakwaters. */
export interface MarinaGroups {
  pontoons: string[];
  breakwaters: string[];
}

export function Marinas({ models }: { models: Models<MarinaGroups> }) {
  const { pontoons, breakwaters, dispose } = useMemo(() => {
    const material = createMaterial();

    const groupFor = (ids: string[]) => {
      const group = new Group();

      for (const id of ids) group.add(new Mesh(models.geometry(id), material));
      castsNearShadow(group);

      return group;
    };

    const pontoons = groupFor(models.metadata.pontoons);
    const breakwaters = groupFor(models.metadata.breakwaters);

    return {
      pontoons,
      breakwaters,
      dispose: () => {
        for (const group of [pontoons, breakwaters]) {
          for (const child of group.children)
            if (child instanceof Mesh) child.geometry.dispose();
        }

        material.dispose();
      },
    };
  }, [models]);

  useEffect(() => dispose, [dispose]);

  useFrame(() => {
    // Afloat, they ride the tide, as the boats do.
    pontoons.position.y = seaLevel.value;
  });

  return (
    <>
      <primitive object={pontoons} name="pontoons" />
      <primitive object={breakwaters} name="breakwaters" />
    </>
  );
}
