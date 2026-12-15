import type { Node } from "three/webgpu";
import { clamp, sin, time, vec3 } from "three/tsl";
import { treeWind } from "../trees/material";
import type { Species } from "./planting";

export const MAX_WIND = 20;

// Bend both representations in the same wind. Height is measured in
// the unstretched model, so the base stays rooted even on a tall instance.
export function bend(
  position: Node<"vec3">,
  height: Node<"float">,
  species: Species
) {
  if (!species.sway) return position;
  const tip = clamp(height.div(species.height - species.root), 0, 1);
  const phase = position.x.mul(0.37).add(position.z.mul(0.21));
  const gust = sin(time.mul(2.4).add(phase)).mul(0.35).add(0.65);

  const shift = clamp(treeWind, -MAX_WIND, MAX_WIND).mul(
    tip.mul(tip).mul(species.sway).mul(gust)
  );

  return position.add(vec3(shift.x, 0, shift.y));
}
