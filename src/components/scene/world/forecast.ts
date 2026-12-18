import { createContext } from "react";
import type { Forecast, ViewSample } from "./prediction";

// Per scene. A consumer may prepare data for the next view, never replace
// the camera or edit its draw lists. A null forecast withdraws the hint.
export type PrepareView = (future: Forecast | null, now: ViewSample) => void;

export const ForecastConsumers = createContext<Set<PrepareView> | null>(null);
