import type { Point } from "../assets/modelPack";
import type { TurbineFarm } from "./WindTurbines";
import type { PlacedLighthouse } from "./Lighthouses";
import type { LatticeTowerSpec } from "./latticeGeometry";
import type { PreparedLights } from "./beacons";

export interface BucketData {
  position: Point;
  yaw: number;
  height: number;
  edge: [number, number][];
}

export interface FountainRules {
  hours: [number, number][][];
  gustFactor: number;
  limit: number;
}

export interface FountainData {
  position: [number, number];
  sensor: [number, number];
  rules: FountainRules;
}

export type FocusData =
  | { kind: "ball"; centre: Point; radius: number }
  | {
      kind: "post";
      base: Point;
      height: number;
      profile: [height: number, radius: number][];
    };

export interface TowerData {
  farms: (TurbineFarm & { feeds: (string | null)[] })[];
  towers: { id: string; position: Point; spec: LatticeTowerSpec }[];
  focus: FocusData[];
  lights: PreparedLights;
}

export interface BeaconData {
  lighthouses: PlacedLighthouse[];
  focus: FocusData[];
}
