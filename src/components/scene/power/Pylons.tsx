import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  type BufferGeometry,
  InstancedBufferAttribute,
  Mesh,
} from "three/webgpu";
import { VIEW_PRIORITY } from "../frameOrder";
import { gridGlowing } from "./energise";
import { towerReach } from "./lod";
import { focalPixels } from "../landmarks/common";
import { castsNearShadow } from "../landmarks/nearShadow";
import { canMultiDraw, InstanceRuns, joinGeometries } from "../multiDraw";
import { bindingsFor } from "../lighting/bindings";
import { useRenderer } from "../renderer";
import { precompileHidden } from "../pipelines";
import { switchedOff } from "../stats";
import { type Cell, cellSeen, intoCells, lookFrom } from "./cells";
import type { PlacedTower } from "./network";
import {
  BODY,
  createTowerGeometry,
  createTowerMaterial,
} from "./pylonGeometry";
import { drawnHeight, SPECS, TowerKind } from "./towers";

/**
 * A square of towers out of view is drawn all the same while it's this
 * near the view's edge, m: a tower's shadow at a low sun is several times
 * its height long, and falls into views the tower stands out of.
 */
const SHADOW_REACH = 400;

/**
 * Gives `geometry` its instances: the `towers` listed in `those`, in that
 * order. Returns the attribute their levels are set in.
 */
function stand(
  geometry: BufferGeometry,
  towers: PlacedTower[],
  those: number[],
  link?: Uint8Array
) {
  const place = new Float32Array(those.length * 4);
  const stands = new Float32Array(those.length * 3);

  those.forEach((tower, i) => {
    const { position, yaw, height, kind } = towers[tower];

    place.set([...position, yaw], i * 4);
    // Its level's filled in after, and again whenever it changes.
    stands.set(
      [(height - SPECS[kind].head) / BODY, 1, link?.[tower] ?? 0],
      i * 3
    );
  });

  const attribute = new InstancedBufferAttribute(stands, 3);

  geometry.setAttribute("place", new InstancedBufferAttribute(place, 4));
  geometry.setAttribute("stands", attribute);

  return attribute;
}

/**
 * Transpower's towers, poles and gantries, all sharing a material. As one
 * object where the renderer can (../multiDraw.ts): every kind's geometry in
 * one buffer and every tower an instance in one more, each kind's in the
 * order of the squares of the map they stand in, and a frame draws the
 * squares of each kind that the view takes in (./cells.ts; 0.3 ms of an
 * M1's frame at a city view for all of them, 2026-12-02). Otherwise (the
 * WebGL fallback, or ?off=towercull) an instanced mesh to a kind, every
 * tower drawn. `carrying` is for when the grid's lit (see energise.ts): how
 * hard each one's line is working (`levels`, 0..1) and whether it's the
 * HVDC link's (`link`), in the towers' order. Without it, they're any
 * line's at its most.
 */
export function Pylons({
  towers,
  carrying,
}: {
  towers: PlacedTower[];
  carrying?: { levels: Float32Array; link: Uint8Array };
}) {
  const link = carrying?.link;
  const levels = carrying?.levels;

  const renderer = useRenderer();
  const { sunIntensity } = bindingsFor(renderer);
  const camera = useThree((state) => state.camera);
  const msaa = renderer.samples > 1;

  const standing = useMemo(() => {
    const material = createTowerMaterial(msaa);
    const kinds = new Map<TowerKind, number[]>();

    towers.forEach(({ kind }, i) => {
      const members = kinds.get(kind);

      if (members) members.push(i);
      else kinds.set(kind, [i]);
    });

    const mesh = (geometry: BufferGeometry, name: string) => {
      const mesh = new Mesh(geometry, material);

      mesh.name = name;
      // Towers are placed in the shader; the geometry's bounds mean nothing.
      mesh.frustumCulled = false;
      castsNearShadow(mesh);

      return mesh;
    };

    if (!canMultiDraw(renderer) || switchedOff("towercull")) {
      const runs = [...kinds].map(([kind, those]) => {
        const geometry = createTowerGeometry(SPECS[kind]);
        const stands = stand(geometry, towers, those, link);
        const one = mesh(geometry, `${kind} towers`);

        one.count = those.length;

        return { mesh: one, stands, towers: those };
      });

      return {
        material,
        meshes: runs.map((run) => run.mesh),
        runs: runs.map(({ stands, towers }) => ({ stands, towers })),
        squares: null,
      };
    }

    const models = [...kinds].map(([kind]) => createTowerGeometry(SPECS[kind]));
    const geometry = joinGeometries(models);

    const groups = geometry.groups.map(({ start, count }) => ({
      start,
      count,
    }));

    for (const model of models) model.dispose();

    geometry.clearGroups();

    // Which tower's at each place among the instances, and each square of
    // each kind: its run of them, and its kind's run of the indices.
    const places: number[] = [];

    const draws: {
      height: number;
      hasLink: boolean;
      cell: Cell;
      start: number;
      count: number;
    }[] = [];

    [...kinds.values()].forEach((those, k) => {
      const balls = those.map((tower) => {
        const { position, height: measured, kind } = towers[tower];
        const height = drawnHeight(SPECS[kind], measured);
        const [x, y, z] = position;

        return { x, y: y + height / 2, z, radius: height };
      });

      const { order, cells } = intoCells(balls);

      for (const cell of cells) {
        const members = order.slice(cell.first, cell.first + cell.count);
        draws.push({
          height: Math.max(...members.map((i) => balls[i].radius)),
          hasLink: members.some((i) => link?.[those[i]]),
          cell: { ...cell, first: places.length + cell.first },
          ...groups[k],
        });
      }

      places.push(...order.map((i) => those[i]));
    });

    const stands = stand(geometry, towers, places, link);
    const list = new InstanceRuns(draws.length);

    list.attach(geometry);
    const pooled = mesh(geometry, "towers");
    precompileHidden(pooled);

    return {
      material,
      meshes: [pooled],
      runs: [{ stands, towers: places }],
      squares: { list, draws },
    };
  }, [towers, link, msaa, renderer]);

  const { meshes, runs, squares } = standing;

  useEffect(() => {
    for (const { stands, towers: those } of runs) {
      those.forEach((tower, i) => stands.setY(i, levels?.[tower] ?? 1));
      stands.needsUpdate = true;
    }
  }, [runs, levels]);

  useEffect(
    () => () => {
      standing.meshes.forEach((mesh) => mesh.geometry.dispose());
      standing.material.dispose();
    },
    [standing]
  );

  // The squares in view, for the camera the frame's drawn from.
  useFrame((state) => {
    if (!squares) return;

    camera.updateMatrixWorld();
    const eye = lookFrom(camera);
    const focal = focalPixels(state);
    squares.list.begin();

    for (const { cell, start, count, height, hasLink } of squares.draws) {
      const limit = towerReach(
        height,
        focal,
        gridGlowing(hasLink, sunIntensity.value)
      );

      if (cellSeen(cell, SHADOW_REACH, eye, limit)) {
        squares.list.append(start, count, cell.first, cell.count);
      }
    }

    meshes[0].visible = squares.list.end() > 0;
  }, VIEW_PRIORITY);

  return (
    <>
      {meshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </>
  );
}
