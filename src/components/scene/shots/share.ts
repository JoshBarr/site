import { type PerspectiveCamera, Vector3 } from "three/webgpu";
import { getMapView } from "../mapView";
import { currentView } from "./shots";

/** Ignore the last centimetre of easing, measured from the last move. */
const STILL = 0.01 ** 2;

// Keep the other parameters as written, including bare flags and ISO times.
function cameraParam(part: string) {
  const key = new URLSearchParams(part).keys().next().value;

  return key === "cam" || key === "map" || key === "zoom";
}

const query = () => location.search.slice(1).split("&").filter(Boolean);

/** Keep the address on the last view held for three seconds. */
export function shareCamera() {
  const initial = query().filter(cameraParam);
  const start = new Vector3();
  const focus = new Vector3();
  const last = new Vector3();
  const aim = new Vector3();
  let startZoom = 1;
  let lastZoom = 1;
  let waiting = 0;

  return (
    camera: PerspectiveCamera,
    target: Vector3,
    touched: boolean,
    delta: number
  ) => {
    const { position } = camera;
    // A trackpad pinch changes the lens without moving either point.
    const zoom = Math.round(camera.zoom * 10000) / 10000;

    // The opening view can still move as the terrain and forecast arrive.
    if (!touched) {
      start.copy(position);
      focus.copy(target);
      last.copy(position);
      aim.copy(target);
      startZoom = lastZoom = zoom;

      return;
    }

    if (
      lastZoom !== zoom ||
      last.distanceToSquared(position) > STILL ||
      aim.distanceToSquared(target) > STILL
    ) {
      last.copy(position);
      aim.copy(target);
      lastZoom = zoom;
      waiting = 3;

      return;
    }

    if (waiting <= 0) return;
    waiting -= delta;

    if (waiting > 0) return;
    const view = currentView();

    if (!view) return;

    const home =
      startZoom === zoom &&
      start.distanceToSquared(position) <= STILL &&
      focus.distanceToSquared(target) <= STILL;

    const url = new URL(location.href);
    const parts = query().filter((part) => !cameraParam(part));

    if (home) {
      parts.push(...initial);
    } else {
      if (getMapView()) parts.push("map");
      parts.push("cam=" + view.map((n) => Number(n.toFixed(2))).join(","));

      if (zoom !== 1) parts.push("zoom=" + zoom);
    }

    url.search = parts.join("&");

    // Keep Next's history entry.
    if (url.href !== location.href)
      history.replaceState(history.state, "", url);
  };
}
