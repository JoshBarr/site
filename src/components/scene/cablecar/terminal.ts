import { DoubleSide, Mesh } from "three/webgpu";
import { castsNearShadow } from "../landmarks/nearShadow";
import { createModelMaterial } from "../models/lod";
import type { Models } from "../assets/modelPack";

const GLASS_OPACITY = 0.15;

export function createTerminal(models: Models<unknown>) {
  const building = createModelMaterial({ roughness: 0.8 });
  const panes = createModelMaterial({ roughness: 0.1 });
  panes.material.transparent = true;
  panes.material.opacity = GLASS_OPACITY;
  panes.material.depthWrite = false;
  // Its far side's seen through its near.
  panes.material.side = DoubleSide;

  const body = new Mesh(models.geometry("terminal"), building.material);
  castsNearShadow(body);
  const windows = new Mesh(models.geometry("glass"), panes.material);

  return {
    body,
    windows,
    /** Lights its windows, 0 by day to 1 at night. */
    light(lit: number) {
      building.lit.value = panes.lit.value = lit;
    },
    dispose() {
      body.geometry.dispose();
      windows.geometry.dispose();
      building.material.dispose();
      panes.material.dispose();
    },
  };
}
