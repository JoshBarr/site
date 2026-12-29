import type { Bounds, Point } from "../assets/modelPack";

export interface Section {
  bounds: Bounds;
  start: number;
  levels: { limit: number; count: number }[];
}

type Finish =
  | { type: "paint"; roughness: number; doubleSided?: boolean }
  | { type: "steel"; colour: string }
  | { type: "tint" }
  | { type: "decal"; map: string }
  | { type: "paving"; map: string; planting?: "wetland" }
  | { type: "cargo" }
  /** A public building modelled by hand: what's solid of it, and its glass. */
  | { type: "civic" }
  | { type: "glazing" }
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
  /** What its simpler meshes were made from, for the bake to know them by. */
  source?: string;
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
