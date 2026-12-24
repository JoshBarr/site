import { SHOTS } from "../../../city/shots";

export { SHOTS };

type View = [
  easting: number,
  northing: number,
  altitude: number,
  targetEasting: number,
  targetNorthing: number,
  targetAltitude: number,
];

export interface Shot {
  /** For `?shot=`. */
  id: string;
  name: string;
  group: string;
  view: View;
}

/** The camera's view now, while the scene's up. */
type ViewSource = () => View | null;

/** Takes the camera to a view: flying there, or cutting. */
type ViewSink = (view: View) => void;

let source: ViewSource | null = null;
let sink: ViewSink | null = null;

/** The scene's camera answers to these while mounted. */
export function connectCamera(get: ViewSource, go: ViewSink) {
  source = get;
  sink = go;

  return () => {
    if (source === get) source = null;

    if (sink === go) sink = null;
  };
}

export function goTo(shot: Shot) {
  sink?.(shot.view);
}

export const currentView = () => source?.() ?? null;

/** `?shot=<id>`, if it names one. */
export function shotFromUrl() {
  const id = new URLSearchParams(location.search).get("shot");

  return SHOTS.find((shot) => shot.id === id) ?? null;
}
