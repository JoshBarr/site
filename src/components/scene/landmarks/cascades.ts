import { Matrix4, Sphere, Vector3 } from "three/webgpu";
import { CSM, type lightsFor, SPLIT_CASTERS } from "../environment";

/** Beyond this distance the 3D trees cast their steady wind lean only. */
export const SWAY_RANGE = 60;

// A region is at least one admission margin wider than the swept object
// on both sides, plus clearance for snapping and the outer blade chord.
export function rotorSpan(radius: number, overhang: number) {
  return Math.ceil((radius + overhang + 10) / 4) * 8;
}

export function trackingSpan(length: number, speed: number) {
  // The aircraft's admission radius includes another 10 m for its gear
  // and wings. Allow for travel between ownership decisions as well.
  return Math.max(64, Math.ceil((length * 0.65 + 20 + speed * 0.15) / 4) * 8);
}

// Don't toggle a fit every time an orbit crosses a rounding boundary.
// Always expand immediately when more coverage is needed.
export function stableExtent(wanted: number, step: number, previous: number) {
  if (wanted <= previous && wanted > (previous / step) * 0.93) return previous;

  return step ** Math.ceil(Math.log(wanted) / Math.log(step));
}

const HOLD = 0.75;

/** Maximum distance from the ideal centre on each axis after snapping. */
export function snapMargin(step: number) {
  return HOLD * step;
}

export function stableCentre(wanted: number, step: number, previous: number) {
  if (!step) return wanted;

  if (Math.abs(wanted - previous) <= snapMargin(step)) return previous;

  return Math.round(wanted / step) * step;
}

// The instance lists arrive after the fit. Use the previous frame's bounds
// to propose a square. Each caster must still fit at its current position
// before it can leave the near map.
export class MovingBounds {
  private group = new Sphere();
  private caster = new Sphere();
  private still = 0;

  // During an orbit the near map refreshes anyway. Distant groups can
  // share that pass until the view has settled for a quarter of a second.
  updateView(changed: boolean, delta: number) {
    this.still = changed ? 0 : this.still + delta;
  }

  include(position: Vector3, radius: number) {
    this.group.union(this.caster.set(position, radius));
  }

  take(centre: Vector3, nearExtent: number, eye: Vector3) {
    if (this.group.isEmpty()) return 0;
    centre.copy(this.group.center);
    // Keep 16 m for admission and travel. A 1024 map must be at least
    // as fine as the 4096 near map. Avoid a wide extra sampling region.
    const span = Math.max(64, Math.ceil((this.group.radius + 16) / 8) * 16);
    this.group.makeEmpty();

    if (this.still < 0.25 && eye.distanceToSquared(centre) > 400 * 400)
      return 0;

    return span <= Math.min(nearExtent / 4, 512) ? span : 0;
  }
}

// The moving layers pack their instances after the shadow fit, so a
// request made this frame is seen by the next fit. Keep it until drawn.
export class NearActivity {
  private motion = false;
  private projected = new Vector3();
  private loads = -1;
  private view = new Matrix4();
  private projection = new Matrix4();

  request() {
    this.motion = true;
  }

  viewChanged(view: Matrix4, projection: Matrix4) {
    return !this.view.equals(view) || !this.projection.equals(projection);
  }

  intersects(
    position: Vector3,
    radius: number,
    clip: Matrix4,
    halfWidth: number
  ) {
    const { x, y } = this.projected.copy(position).applyMatrix4(clip);

    return Math.max(Math.abs(x), Math.abs(y)) <= 1 + radius / halfWidth;
  }

  interval(
    view: Matrix4,
    projection: Matrix4,
    loads: number,
    tracking: boolean
  ) {
    if (this.motion || tracking || loads !== this.loads) return 0.1;

    // Camera-dependent LODs and newly visible tiles can change inside a
    // fixed fit. Keep a slow refresh for untracked edits to scene objects.
    if (this.viewChanged(view, projection)) return 0.2;

    return 1;
  }

  rendered(view: Matrix4, projection: Matrix4, loads: number) {
    this.motion = false;
    this.loads = loads;
    this.view.copy(view);
    this.projection.copy(projection);
  }
}

export function createCascades({
  nearShadowClip,
  nearShadowLight,
}: ReturnType<typeof lightsFor>) {
  const nearActivity = new NearActivity();
  const movingBounds = new MovingBounds();

  /** A distant train or rotor shouldn't keep an unrelated map awake. */
  function movingCaster(position: Vector3, radius: number, live?: boolean) {
    if (!CSM) return;

    if (
      !nearActivity.intersects(
        position,
        radius,
        nearShadowClip.value,
        nearShadowLight.shadow.camera.right
      )
    )
      return;

    // A coarse vehicle without a separate shadow draw can only wake the cache.
    if (SPLIT_CASTERS && live !== undefined)
      movingBounds.include(position, radius);

    if (!live) nearActivity.request();
  }

  return { nearActivity, movingBounds, movingCaster };
}
