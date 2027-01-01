import type { Bounds, Point } from "../assets/modelPack";

export interface Section {
  bounds: Bounds;
  start: number;
  levels: { limit: number; count: number }[];
}

export type Finish =
  | { type: "paint"; roughness: number; doubleSided?: boolean }
  | { type: "steel"; colour: string }
  | { type: "tint" }
  | { type: "decal"; map: string }
  | { type: "paving"; map: string; planting?: "wetland" }
  /** Ground cut to lie on the terrain, and the lines painted on that. */
  | { type: "laid"; line?: boolean }
  | { type: "cargo" }
  | { type: "boxes"; sections?: Section[]; tidalDrop?: number };

export interface Detail {
  id: string;
  name: string;
  position: Point;
  yaw?: number;
  finish: Finish;
  limit: number;
  fineBelow?: number;
  /** Optional final silhouette in the base tile, before culling at limit. */
  farFrom?: number;
  toggle?: string;
  post?: { base: Point; height: number; radius: number };
}

export interface DetailPage {
  key: string;
  bounds: Bounds;
  limit: number;
  revision: string;
  refinement?: { revision: string; limit: number; bounds: Bounds };
}

export interface DetailManifest {
  origin: [number, number];
  rootSize: number;
  pages: DetailPage[];
  clearings: Point[];
  beacons: import("../landmarks/beacons").PreparedLights;
}
