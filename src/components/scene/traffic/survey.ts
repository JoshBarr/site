import { Box3, Group, Mesh, Vector3, type Frustum } from "three/webgpu";
import { edgePage } from "./edgeProfile";
import { pixelAngle } from "../landmarks/common";
import { fetchPack, type Models } from "../assets/modelPack";
import { shelterGroup, shelterMaterials, type Shelter } from "./busShelters";
import { streetFinish, streetEdgeLOD } from "./streetFinish";
import { holdStill } from "../still";

export interface StreetSurveyIndex {
  streets: string[];
  edges: [number, number, number, number][];
  shelters?: Shelter[];
}

interface Page {
  x: number;
  z: number;
  box: Box3;
  pending?: AbortController;
  shelters?: boolean;
  shelterPack?: Models<{ near: boolean; far: boolean }>;
  strips?: ReturnType<typeof edgePage>;
  retry?: number;
  close?: boolean;
  mesh?: Mesh;
  models?: ReturnType<typeof shelterGroup>;
}

async function profile(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });

  if (!response.ok || !response.body)
    throw Error("Street edge " + url + " " + response.status);

  return response.arrayBuffer();
}

export class StreetSurvey {
  readonly seal = streetFinish(true);
  readonly group = new Group();
  private profile = streetFinish(false, "profile");
  private paint = streetFinish(false, "paint");
  private materials = shelterMaterials();
  private pages = new Map<number, Page>();
  private active = new Set<Page>();
  private loading = 0;
  constructor(
    private root: string,
    index: StreetSurveyIndex
  ) {
    for (const [x, z, low, high] of index.edges) {
      const box = new Box3(
        new Vector3(x * 256 - 16, low - 3, z * 256 - 16),
        new Vector3(x * 256 + 272, high + 3, z * 256 + 272)
      );

      this.pages.set(x * 1024 + z, { x, z, box });
    }

    for (const row of index.shelters ?? []) {
      const [, x, y, z] = row;

      const page = this.pages.get(
        Math.floor(x / 256) * 1024 + Math.floor(z / 256)
      );

      if (!page) continue;

      page.shelters = true;
      page.box.min.y = Math.min(page.box.min.y, y - (row[8] ?? 1));
      page.box.max.y = Math.max(page.box.max.y, y + 3);
    }
  }

  private async load(page: Page) {
    const controller = new AbortController();
    page.pending = controller;
    this.active.add(page);
    this.loading++;
    const key = page.x + "_" + page.z + ".bin";
    const { signal } = controller;

    try {
      const [buffer, shelters] = await Promise.all([
        profile(this.root + "/prepared/edges/" + key, signal),
        page.shelters
          ? fetchPack<{ near: boolean; far: boolean }>(
              this.root + "/prepared/shelters/" + key,
              signal
            ).catch((error) => {
              if (!signal.aborted) console.error(error);

              return undefined;
            })
          : undefined,
      ]);

      if (signal.aborted) return;
      const strips = edgePage(buffer, page.x, page.z, page.box);
      page.strips = strips;
      page.shelterPack = shelters;
      page.mesh = new Mesh(strips.profile, this.profile);
      page.mesh.receiveShadow = true;
      page.mesh.visible = false;

      if (strips.paint) {
        const paint = new Mesh(strips.paint, this.paint);
        paint.receiveShadow = true;
        page.mesh.add(paint);
      }

      this.group.add(holdStill(page.mesh));
    } catch (error) {
      if (!signal.aborted) {
        page.retry = performance.now() + 30000;
        console.error(error);
      }
    } finally {
      this.loading--;

      if (page.pending === controller) page.pending = undefined;
    }
  }

  private detail(page: Page, close: boolean) {
    page.close = close;
    page.strips!.detail(close);
    const pack = page.shelterPack;

    if (!pack) return;
    const level = close ? "near" : "far";
    page.models?.dispose();
    page.models = shelterGroup(
      {
        frame: pack.geometry(level),
        glass: pack.metadata[level]
          ? pack.geometry(level + "Glass")
          : undefined,
      },
      this.materials
    );
    page.mesh!.add(holdStill(page.models.group));
  }

  private drop(page: Page) {
    page.pending?.abort();
    page.pending = undefined;
    page.models?.dispose();
    page.models = undefined;
    page.strips?.paint?.dispose();
    page.strips = undefined;
    page.shelterPack = undefined;

    if (page.mesh) {
      this.group.remove(page.mesh);
      page.mesh.geometry.dispose();
      page.mesh = undefined;
    }

    page.close = undefined;
    this.active.delete(page);
  }
  update(eye: Vector3, view: Frustum) {
    const detail = (page: Page, distance: number) =>
      streetEdgeLOD.select(
        distance * (page.close ? 0.9 : 1),
        pixelAngle.value
      ) === "kerb";

    for (const page of this.active) {
      const distance = page.box.distanceToPoint(eye);

      if (distance > 640) {
        this.drop(page);
        continue;
      }

      if (page.mesh) {
        page.mesh.visible = distance < 450 && view.intersectsBox(page.box);
        const near = detail(page, distance);

        if (page.mesh.visible && page.close !== near) this.detail(page, near);
      }
    }

    if (this.loading >= 3) return;

    let next: Page | undefined,
      score = Infinity;

    const cx = Math.floor(eye.x / 256),
      cz = Math.floor(eye.z / 256);

    for (let x = cx - 3; x <= cx + 3; x++)
      for (let z = cz - 3; z <= cz + 3; z++) {
        const page = this.pages.get(x * 1024 + z);

        if (
          !page ||
          page.mesh ||
          page.pending ||
          (page.retry && page.retry > performance.now())
        )
          continue;
        const distance = page.box.distanceToPoint(eye);

        if (distance > 490) continue;

        const priority = distance + (view.intersectsBox(page.box) ? 0 : 500);

        if (priority < score) {
          score = priority;
          next = page;
        }
      }

    if (next) void this.load(next);
  }
  dispose() {
    for (const page of this.active) this.drop(page);
    this.seal.dispose();
    this.profile.dispose();
    this.paint.dispose();
    this.materials.frame.dispose();
    this.materials.glass.dispose();
  }
}
