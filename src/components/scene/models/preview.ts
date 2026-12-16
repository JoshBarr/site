import type { ReactNode } from "react";

const fleetLevels = ["Close", "Medium", "Low", "Far"] as const;
const roadLevels = ["Close", "Medium", "Far"] as const;
const plantLevels = ["Close", "Far", "Hidden"] as const;

type Level = (typeof fleetLevels)[number];

export type Detail = Level | "Hidden";

export interface Residency {
  drawn: Detail;
  layers?: readonly Detail[];
  state: "ready" | "loading" | "error";
  triangles: number;
  frame?: number;
}

export type Report = (status: Residency) => void;

export interface PreviewModel {
  name: string;
  reference: string;
  search?: string;
  code?: string;
  length: number;
  width: number;
  centre: number;
  planCentre?: number;
  scale: number;
  thresholds: number[] | ((pixelAngle: number) => readonly number[]);
  select?: (pixels: number, pixelAngle: number) => Detail;
  overlap?: (distance: number) => readonly Level[];
  bakeInfo?: (renderedPixels: number) => { size: number; views: number };
  plant?: boolean;
  airborne?: boolean;
  retracts?: boolean;
  wheels?: boolean;
  registrations?: string[];
  variants?: PreviewModel[];
  sharedWith?: string;
  drawing?: { name: string; url: string };
  build: (
    level: Level,
    gear: boolean,
    registration: number
  ) => {
    triangles: number;
    draw: (
      wire: boolean,
      pixels: number,
      rolling: boolean,
      report: Report,
      automaticDistance?: number
    ) => ReactNode;
    dispose?: () => void;
  };
}

export function levelsFor(item: PreviewModel): readonly Detail[] {
  if (item.overlap) return fleetLevels;

  return item.plant ? plantLevels : item.wheels ? roadLevels : fleetLevels;
}

export function detailName(item: PreviewModel, level: Detail) {
  if (item.overlap) return level === "Far" ? "Card" : level;

  if (item.plant && level !== "Hidden")
    return level === "Close" ? "Mesh" : "Card";

  return level;
}

export function adjacent(levels: readonly Detail[], chosen: Detail) {
  const i = levels.indexOf(chosen);
  const next = levels[i + 1];

  // Prefer a visible comparison. A forced cull still compares to the card.
  return next && next !== "Hidden" ? next : levels[i - 1];
}

// Geometry uses CSS pixels, even when a denser target requests a bigger atlas.
// Use the same virtual lens for the fixed side and top inspection views.
export const previewFov = 35;

export function previewAngle(height: number) {
  return (2 * Math.tan((previewFov * Math.PI) / 360)) / Math.max(1, height);
}
