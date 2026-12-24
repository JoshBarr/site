import type { Bounds, Point } from "../assets/modelPack";
import type { BoreData } from "../tunnels/Tunnels";
import type { CableCarLine, CarWay } from "../cablecar/line";
import type { PreparedNetwork } from "./network";
import type { Crossing } from "./crossingWatch";

export interface TrackPage {
  bounds: Bounds;
  key: string;
  revision: string;
  chunks: number;
}

export interface RailData extends BoreData {
  network: PreparedNetwork;
  stations: [number, number][];
  crossings: Crossing[];
  pages: TrackPage[];
}

export type PackedWay = Omit<CarWay, "points"> & { points: Point[] };

export interface CableData extends BoreData {
  ways: [PackedWay, PackedWay];
  stops: CableCarLine["stops"];
  tracks: number;
}
