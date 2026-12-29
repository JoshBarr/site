import { WorldQuery } from "../world/sources";
import { useRenderer } from "../renderer";
import { loadPlantSheet } from "../vegetation/loadSheet";
import { wetlandSheet } from "../vegetation/plantSheets";
import { wetlandGrass } from "../vegetation/wetlandGrass";
import type { VegetationLayer } from "../vegetation/layer";
import type { PlantSite } from "../vegetation/planting";
import { useContext, useEffect, useMemo, useState } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Frustum,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  Vector3,
} from "three/webgpu";
import { VISIBILITY_PRIORITY } from "../frameOrder";
import { boxOf, type Models } from "../assets/modelPack";
import { PreparedModels, useModels } from "../assets/PreparedModels";
import { compileLOD } from "../assets/lod";
import { viewFrustum } from "../geometryPool";
import { MID_SHADOW_LAYER, seaLevel } from "../environment";
import { castsNearShadow } from "../landmarks/nearShadow";
import { pixelAngle } from "../landmarks/common";
import { ObstructionLights } from "../landmarks/ObstructionLights";
import { addFocusSubjects } from "../lens";
import { track } from "../loading";
import { switchedOff } from "../stats";
import type { TileIndex } from "../terrain/manifest";

import { castsNothing, Finishes } from "./finish";
import { sectionVisibility } from "./sections";
import type { Detail, DetailManifest } from "./types";

/** ?off=detaillod: every model whole at any distance, to compare with. */
const whole = () => switchedOff("detaillod");

export function detailLOD({
  fineBelow,
  farFrom,
  limit,
}: Pick<Detail, "fineBelow" | "farFrom" | "limit">) {
  return compileLOD([
    ...(fineBelow
      ? [{ id: "fine", kind: "mesh", maxMetresPerPixel: fineBelow } as const]
      : []),
    { id: "base", kind: "mesh", maxMetresPerPixel: farFrom ?? limit },
    ...(farFrom
      ? [{ id: "far", kind: "mesh", maxMetresPerPixel: limit } as const]
      : []),
    { id: "hidden", kind: "cull" },
  ]);
}

function build(item: Detail, models: Models<Detail[]>, finishes: Finishes) {
  const { finish, id, position } = item;
  const geometry = models.geometry(id);
  const far = item.farFrom ? models.geometry(id + "-far") : undefined;

  const material = finishes.for(finish);
  let mesh: Mesh;
  let update: ReturnType<typeof sectionVisibility> | undefined;

  if (finish.type === "boxes") {
    // Visibility compacts a private copy. Never mutate the source pack.
    const matrix = geometry.getAttribute("matrix");
    const paint = geometry.getAttribute("paint");
    const boxes = new InstancedMesh(geometry, material, matrix.count);
    boxes.instanceMatrix.array.set(matrix.array);
    boxes.instanceColor = new InstancedBufferAttribute(paint.array.slice(), 3);
    boxes.boundingBox = geometry.boundingBox;
    boxes.boundingSphere = geometry.boundingSphere;
    geometry.deleteAttribute("matrix");
    geometry.deleteAttribute("paint");
    mesh = boxes;

    if (finish.sections) {
      geometry.setAttribute("lamp", geometry.getAttribute("lamp").clone());
      update = sectionVisibility(
        boxes,
        finish.sections.map(({ bounds, start, levels }) => ({
          bounds: boxOf(bounds),
          start,
          levels,
          count: levels.reduce((n, l) => n + l.count, 0),
        }))
      );
    }
  } else {
    mesh = new Mesh(geometry, material);
  }

  mesh.name = item.name;
  mesh.position.set(...position);
  mesh.rotation.y = item.yaw ?? 0;
  mesh.updateMatrix();
  castsNearShadow(mesh);

  if (castsNothing(finish)) mesh.castShadow = false;

  // In place of a building, whose shadow's in the map past the near one's.
  if (finish.type === "civic") mesh.layers.enable(MID_SHADOW_LAYER);
  const bounds = geometry.boundingBox!.clone().applyMatrix4(mesh.matrix);
  const lod = detailLOD(item);

  return {
    mesh,
    geometry,
    far,
    item,
    bounds,
    lod,
    update,
    drop: finish.type === "boxes" ? finish.tidalDrop : undefined,
    dispose() {
      if (mesh instanceof InstancedMesh) mesh.dispose();
      geometry.dispose();
      far?.dispose();
    },
  };
}

type Vegetation = VegetationLayer | null;

function usePlanting(
  items: Detail[],
  extra: Models | null,
  vegetation: Vegetation
) {
  const world = useContext(WorldQuery);
  const renderer = useRenderer();

  useEffect(() => {
    if (!extra || !vegetation) return;

    const beds = items.filter(
      ({ finish }) => finish.type === "paving" && finish.planting === "wetland"
    );

    if (!beds.length) return;
    const controller = new AbortController();
    const { signal } = controller;
    const release: (() => void)[] = [];

    if (world) world.wetland = "pending";

    async function plant(models: Models, layer: VegetationLayer) {
      const map = await loadPlantSheet(renderer, wetlandSheet);

      if (signal.aborted) return map.dispose();

      for (const { id, position } of beds) {
        const data = models.geometry(id + "-plants");
        const at = data.getAttribute("position");
        const size = data.getAttribute("scale");

        const sites = Array.from({ length: at.count }, (_, i): PlantSite => [
          at.getX(i),
          at.getZ(i),
          size.getX(i),
        ]);

        release.push(
          layer.plant(
            {
              species: wetlandGrass,
              sites,
              origin: new Vector3(...position),
              ground: (_x, _z, i) => at.getY(i),
            },
            { map, row: 0, rows: 1 }
          )
        );
        data.dispose();
      }

      if (world) world.wetland = "ready";
    }

    track(plant(extra, vegetation)).catch((e) => {
      if (signal.aborted) return;

      if (world) world.wetland = "failed";
      console.error("[planting]", e);
    });

    return () => {
      controller.abort();
      release.forEach((remove) => remove());

      if (world) world.wetland = undefined;
    };
  }, [extra, items, renderer, vegetation, world]);
}

function Page({
  models,
  vegetation,
  finishes,
  refine,
}: {
  vegetation: Vegetation;
  models: Models<Detail[]>;
  finishes: Finishes;
  refine?: string;
}) {
  const extra = useModels(refine);
  const view = useMemo(() => new Frustum(), []);

  const items = useMemo(
    () => models.metadata.filter((d) => !d.toggle || !switchedOff(d.toggle)),
    [models]
  );

  usePlanting(items, extra, vegetation);

  const draws = useMemo(
    () => items.map((item) => build(item, models, finishes)),
    [items, models, finishes]
  );

  // Keep drawing the base tile until the close meshes arrive. A failed
  // refinement must never open a hole or restart the base tile.
  const fine = useMemo(() => {
    const shapes = new Map<string, ReturnType<Models["geometry"]>>();

    if (extra)
      for (const item of items)
        if (item.fineBelow) shapes.set(item.id, extra.geometry(item.id));

    return shapes;
  }, [items, extra]);

  useEffect(() => () => fine.forEach((shape) => shape.dispose()), [fine]);

  useEffect(() => () => draws.forEach((d) => d.dispose()), [draws]);
  useEffect(
    () =>
      addFocusSubjects(
        items.flatMap(({ post }) =>
          post
            ? [
                {
                  kind: "post" as const,
                  base: post.base,
                  height: post.height,
                  radius: () => post.radius,
                },
              ]
            : []
        )
      ),
    [items]
  );
  useFrame(({ camera }) => {
    const angle = pixelAngle.value;
    viewFrustum(camera, view);

    for (const {
      mesh,
      geometry,
      far,
      item,
      bounds,
      lod,
      update,
      drop,
    } of draws) {
      const wanted = lod.select(bounds.distanceToPoint(camera.position), angle);
      const level = wanted !== "hidden" && whole() ? "fine" : wanted;
      mesh.visible = level !== "hidden";

      if (!mesh.visible) continue;

      const next =
        level === "far" ? far : level === "fine" ? fine.get(item.id) : geometry;

      mesh.geometry = next ?? geometry;

      if (item.finish.type === "cargo")
        mesh.count = mesh.geometry.getAttribute("place").count;

      if (drop) mesh.scale.y = (drop - seaLevel.value) / drop;
      update?.(camera.position, angle, view);
    }
  }, VISIBILITY_PRIORITY);

  return draws.map(({ mesh }) => <primitive key={mesh.uuid} object={mesh} />);
}

function Pages({
  manifest,
  root,
  vegetation,
}: {
  vegetation: Vegetation;
  manifest: DetailManifest;
  root: string;
}) {
  const pages = useMemo(
    () =>
      manifest.pages.map((page) => ({
        ...page,
        box: boxOf(page.bounds),
        fineBox: page.refinement && boxOf(page.refinement.bounds),
        active: false,
        fine: false,
      })),
    [manifest]
  );

  const [resident, setResident] = useState<typeof pages>([]);

  const finishes = useMemo(() => new Finishes(root), [root]);
  useEffect(() => () => finishes.dispose(), [finishes]);

  const lights = manifest.beacons;
  // Include nearby off-screen casters and keep a wider eviction margin on
  // the way out. Three culls individual meshes separately for each pass.
  useFrame(({ camera }) => {
    let changed = false;

    for (const page of pages) {
      const metres =
        page.box.distanceToPoint(camera.position) * pixelAngle.value;

      const active = metres < page.limit * (page.active ? 1.6 : 1.2);

      // A long pier can share this tile without needing any refinement.
      const fine =
        active &&
        !!page.refinement &&
        !!page.fineBox &&
        (whole() ||
          page.fineBox.distanceToPoint(camera.position) * pixelAngle.value <
            page.refinement.limit * (page.fine ? 1.8 : 1.3));

      if (active === page.active && page.fine === fine) continue;
      page.fine = fine;
      page.active = active;
      changed = true;
    }

    if (changed) setResident(pages.filter((page) => page.active));
  }, VISIBILITY_PRIORITY);

  return (
    <>
      <primitive object={finishes.standIns} />
      {!!lights.scales.length && <ObstructionLights lights={lights} />}
      {resident.map(({ key, revision, fine, refinement }) => (
        <PreparedModels<Detail[]>
          key={key}
          url={root + "/" + key + ".bin?v=" + revision}
        >
          {(models) => (
            <Page
              vegetation={vegetation}
              finishes={finishes}
              models={models}
              refine={
                fine && refinement
                  ? root + "/" + key + ".fine.bin?v=" + refinement.revision
                  : undefined
              }
            />
          )}
        </PreparedModels>
      ))}
    </>
  );
}

export function Details({
  index,
  root,
  vegetation,
}: {
  vegetation: Vegetation;
  index: TileIndex;
  root: string;
}) {
  const [manifest, setManifest] = useState<DetailManifest | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function load() {
      const response = await fetch(root + "/manifest.json", { signal });

      if (!response.ok) throw Error("Detail manifest " + response.status);
      const data: DetailManifest = await response.json();

      if (
        data.rootSize !== index.manifest.rootSize ||
        data.origin.some((v, i) => v !== index.manifest.origin[i])
      )
        throw Error("Detail and terrain grids differ");

      if (!signal.aborted) setManifest(data);
    }

    track(load()).catch((error) => {
      if (!signal.aborted) console.error("[details]", error);
    });

    return () => controller.abort();
  }, [root, index]);

  return (
    manifest && (
      <Pages vegetation={vegetation} manifest={manifest} root={root} />
    )
  );
}
