import { Vector3 } from "three/webgpu";
import { CSM, lightsFor, SPLIT_CASTERS } from "../environment";
import { perRenderer } from "../rendererResources";
import { bindingsFor } from "../lighting/bindings";
import { createCascades } from "./cascades";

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

/** All layers in this renderer agree on the last near fit and live membership. */
export const castersFor = perRenderer((renderer) => {
  const lights = lightsFor(renderer);
  const { liveBounds, liveShadowLight } = lights;
  const { sunDirection, clearRadius, clearAround } = bindingsFor(renderer);
  const cascades = createCascades(lights);
  const { movingCaster, nearActivity } = cascades;
  const liveRegion = new LiveRegion();
  let width = 0;
  let distant = false;
  let elapsed = Infinity;

  /** Start the live pass only if a caster actually turns up. */
  function beginLiveFrame(
    halfWidth: number | null,
    delta = 0,
    refresh = false,
    remote = false
  ) {
    if (refresh) distant = remote;
    // A new fit, or a previously empty map, needs depth on its first frame.
    elapsed = refresh || !liveBounds.value.z ? Infinity : elapsed + delta;

    if (halfWidth !== null) width = halfWidth;
    liveBounds.value.z = 0;
    liveShadowLight.shadow.needsUpdate = false;
  }

  function requestLiveShadow(slow = false) {
    liveBounds.value.z = width;

    if (slow && elapsed < 0.1) return;
    elapsed = 0;
    liveShadowLight.shadow.needsUpdate = true;
  }

  function castsLive(
    id: string,
    position: Vector3,
    radius: number,
    moving: boolean,
    rate: "auto" | "fast" = "auto"
  ) {
    const live = liveRegion.owns(id, position, radius, moving);

    if (moving && (!live || SPLIT_CASTERS))
      movingCaster(position, radius, live);

    if (!live) return false;

    // Start the handover before a vehicle drives out of the live square.
    // Ownership itself must stay fixed until the cached map is rewritten.
    if (CSM && (!moving || !liveRegion.includes(position, radius + 8)))
      nearActivity.request();
    requestLiveShadow(rate === "auto" && distant);

    return true;
  }

  return {
    nearShadowLight: lights.nearShadowLight,
    midShadowLight: lights.midShadowLight,
    nearShadowClip: lights.nearShadowClip,
    liveBounds,
    liveShadowLight,
    ...cascades,
    sunDirection,
    clearRadius,
    clearAround,
    liveRegion,
    beginLiveFrame,
    requestLiveShadow,
    castsLive,
  };
});

export type Casters = ReturnType<typeof castersFor>;
