import { Vector3 } from "three/webgpu";
import { getMapView } from "../mapView";
import { currentView } from "./shots";

/** Ignore the last centimetre of easing, measured from the last move. */
const STILL = 0.01 ** 2;

// Keep the other parameters as written, including bare flags and ISO times.
function cameraParam(part: string) {
  const key = new URLSearchParams(part).keys().next().value;

  return key === "cam" || key === "map";
}

const query = () => location.search.slice(1).split("&").filter(Boolean);

/** Keep the address on the last view held for five seconds. */
export function shareCamera() {
  const initial = query().filter(cameraParam);
  const start = new Vector3();
  const focus = new Vector3();
  const last = new Vector3();
  const aim = new Vector3();
  let waiting = 0;

  return (
    position: Vector3,
    target: Vector3,
    touched: boolean,
    delta: number
  ) => {
    // The opening view can still move as the terrain and forecast arrive.
    if (!touched) {
      start.copy(position);
      focus.copy(target);
      last.copy(position);
      aim.copy(target);

      return;
    }

    if (
      last.distanceToSquared(position) > STILL ||
      aim.distanceToSquared(target) > STILL
    ) {
      last.copy(position);
      aim.copy(target);
      waiting = 5;

      return;
    }

    if (waiting <= 0) return;
    waiting -= delta;

    if (waiting > 0) return;
    const view = currentView();

    if (!view) return;

    const home =
      start.distanceToSquared(position) <= STILL &&
      focus.distanceToSquared(target) <= STILL;

    const url = new URL(location.href);
    const parts = query().filter((part) => !cameraParam(part));

    if (home) {
      parts.push(...initial);
    } else {
      if (getMapView()) parts.push("map");
      parts.push("cam=" + view.map((n) => Number(n.toFixed(2))).join(","));
    }

    url.search = parts.join("&");

    // Keep Next's history entry.
    if (url.href !== location.href)
      history.replaceState(history.state, "", url);
  };
}
