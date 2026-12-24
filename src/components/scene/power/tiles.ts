import type { Point } from "../assets/modelPack";
import type { PlacedTower } from "./network";
import type { TowerKind } from "./towers";

export type Kind = TowerKind | "wires" | "cables";

export interface Reach {
  centre: Point;
  radius: number;
  height: number;
  gauge: number;
  hasLink: boolean;
  cable: boolean;
}

interface PowerPage extends Reach {
  key: string;
  revision: string;
}

interface PowerCell extends Reach {
  first: number;
  count: number;
}

export interface PowerRun {
  kind: Kind;
  cells: PowerCell[];
}

export interface PowerIndex {
  pages: PowerPage[];
  // One template per model. The capacity includes every page, so incoming
  // tiles never replace GPU buffers or trigger shader recompilation.
  templates: { kind: Kind; capacity: number; first: number; count: number }[];
  cells: number;
  cableName: string;
  terminal: [number, number];
  start: PlacedTower;
  stations: string[];
}
