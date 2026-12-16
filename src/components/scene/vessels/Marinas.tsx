import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, Mesh, MeshStandardNodeMaterial } from "three/webgpu";
import { attribute, vec3 } from "three/tsl";
import { nztmToWorld, type TileIndex } from "../terrain/manifest";
import { VERTICAL_SCALE } from "../terrain/scale";
import { seaLevel } from "../environment";
import { castsNearShadow } from "../landmarks/nearShadow";
import { BREAKWATERS, PONTOONS } from "./marinaOutlines";
import {
  createSolidsGeometry,
  PONTOON_FREEBOARD,
  type Solid,
} from "./marinaGeometry";

// The marinas' pontoons and breakwaters (scripts/vessels/marinas.mjs): the
// walkways and fingers the moored boats (Moored.tsx) lie alongside, which
// float, and the breakwaters round them the terrain's too coarse to have,
// Clyde Quay's thin concrete walls and the rock mounds at Seaview, Evans Bay
// and Mana. Heights are guesses, from photos.

/** A pontoon's float below the water, m. */
const DRAUGHT = 0.6;

/** A concrete breakwater's top above mean sea level, m, and its foot. */
const WALL_CREST = 2.2;
const WALL_FOOT = -3;

/** A rock breakwater's crest, its foot, and how far its foot spreads, m. */
const ROCK_CREST = 3;
const ROCK_FOOT = -2;
const ROCK_SPREAD = 2.5;

/**
 * Greys, the tops' and the sides': weathered concrete, darker than the white
 * boats, and floats darker still, as in photos of Chaffers.
 */
const PONTOON_TONE: Solid["tone"] = [0.3, 0.16];
const WALL_TONE: Solid["tone"] = [0.36, 0.3];
const ROCK_TONE: Solid["tone"] = [0.26, 0.22];

function createMaterial() {
  const material = new MeshStandardNodeMaterial({ roughness: 0.9 });
  material.colorNode = vec3(attribute<"float">("tone", "float"));

  return material;
}

/** The marinas' pontoons, riding the tide, and their breakwaters. */
export function Marinas({ index }: { index: TileIndex }) {
  const { pontoons, breakwaters, dispose } = useMemo(() => {
    const scale = VERTICAL_SCALE;

    const toWorld = (easting: number, northing: number) =>
      nztmToWorld(index.manifest, easting, northing);

    const material = createMaterial();

    // Mana and the city are kilometres apart. Bound each cluster separately
    // so neither the viewer nor a small shadow map draws the whole harbour.
    const clusters = (solids: Solid[]) => {
      const group = new Group();
      const cells = new Map<string, Solid[]>();

      for (const solid of solids) {
        const [e, n] = solid.outline[0];
        const key = Math.floor(e / 2000) + "/" + Math.floor(n / 2000);
        const cell = cells.get(key);

        if (cell) cell.push(solid);
        else cells.set(key, [solid]);
      }

      for (const cell of cells.values()) {
        const geometry = createSolidsGeometry(cell, toWorld);
        group.add(new Mesh(geometry, material));
      }

      castsNearShadow(group);

      return group;
    };

    const pontoons = clusters(
      PONTOONS.map((outline) => ({
        outline,
        top: PONTOON_FREEBOARD,
        bottom: -DRAUGHT,
        batter: 0,
        tone: PONTOON_TONE,
      }))
    );

    const breakwaters = clusters(
      BREAKWATERS.map(({ rock, outline }) => ({
        outline,
        top: (rock ? ROCK_CREST : WALL_CREST) * scale,
        bottom: (rock ? ROCK_FOOT : WALL_FOOT) * scale,
        batter: rock ? ROCK_SPREAD : 0,
        tone: rock ? ROCK_TONE : WALL_TONE,
      }))
    );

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
  }, [index]);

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
