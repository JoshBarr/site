import { Vector3 } from "three/webgpu";
import { liveBounds, liveShadowLight } from "../environment";

/** Ownership changes only when the near map is replaced. Keep a margin for
 * motion until then, and a wider one for admission than for retention. */
export class LiveRegion {
  private previous = new Set<string>();
  private current = new Set<string>();
  private centre = new Vector3();
  private radius = 0;
  private refreshing = false;

  begin(refreshing: boolean, centre: Vector3, radius: number) {
    this.refreshing = refreshing;

    if (!refreshing) return;
    this.centre.copy(centre);
    this.radius = radius;
    const old = this.previous;
    this.previous = this.current;
    this.current = old;
    this.current.clear();
  }

  get open() {
    return this.radius > 0;
  }

  includes(position: Vector3, radius: number) {
    const room = this.radius - radius;

    return room > 0 && position.distanceToSquared(this.centre) < room * room;
  }

  owns(id: string, position: Vector3, radius: number, moving: boolean) {
    if (
      this.refreshing &&
      moving &&
      this.includes(position, radius + (this.previous.has(id) ? 2 : 8))
    ) {
      this.current.add(id);
    }

    return this.current.has(id);
  }
}

export const liveRegion = new LiveRegion();
let width = 0;

/** Start the live pass only if a caster actually turns up. */
export function beginLiveFrame(halfWidth: number) {
  width = halfWidth;
  liveBounds.value.z = 0;
  liveShadowLight.shadow.needsUpdate = false;
}

export function requestLiveShadow() {
  liveBounds.value.z = width;
  liveShadowLight.shadow.needsUpdate = true;
}

export function castsLive(
  id: string,
  position: Vector3,
  radius: number,
  moving: boolean
) {
  if (!liveRegion.owns(id, position, radius, moving)) return false;
  requestLiveShadow();

  return true;
}
