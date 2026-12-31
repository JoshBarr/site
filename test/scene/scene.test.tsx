// @vitest-environment happy-dom
import { CameraControlsImpl } from "@react-three/drei";
import { act } from "@react-three/test-renderer";
import {
  DirectionalLight,
  PerspectiveCamera,
  Sprite,
  Vector3,
} from "three/webgpu";
import { afterEach, describe, expect, it } from "vitest";
import type { Aircraft } from "../../src/lib/flights";
import type { Train } from "../../src/lib/trains";
import { LIVE_SHADOW_LAYER } from "../../src/components/scene/environment";
import { modelled } from "../../src/components/scene/buildings/modelled";
import { pixelAngle } from "../../src/components/scene/landmarks/common";
import { drawnAssets } from "../../src/components/scene/sceneInfo";
import { scheduleFor } from "../../src/components/scene/stagger";
import { treeViewer } from "../../src/components/scene/trees/material";
import {
  currentView,
  goTo,
  SHOTS,
} from "../../src/components/scene/shots/shots";
import {
  follow,
  followVehicle,
  getSnapshot,
  setCut,
  stop,
  subject,
} from "../../src/components/scene/follow/store";
import {
  getMapView,
  MAP_DISTANCE,
  MAP_POLAR_ANGLE,
  MAP_ZOOM,
  setMapView,
} from "../../src/components/scene/mapView";
import { renderScene, shown } from "./render";

/** Midsummer in Wellington, NZDT. */
const NOON = new Date("2026-01-15T12:00:00+13:00");
const MIDNIGHT = new Date("2026-01-15T00:00:00+13:00");

/** Under the test weather's cloud base, 900 m, as views are put. */
const UNDER_DECK = 800;

/**
 * An A320 cruising north over the harbour, above where landing lights go on,
 * for the last minute: planes are drawn half a minute behind.
 */
function cruising(): Aircraft {
  const now = Date.now();

  return {
    hex: "c81e2f",
    callsign: "ANZ123",
    registration: "ZK-OXB",
    type: "A320",
    category: "A3",
    route: null,
    fixes: [
      [1752500, 5420000, 5000, now - 60_000, 200, 0, 0],
      [1752500, 5432000, 5000, now, 200, 0, 0],
    ],
  };
}

/** A jet taxiing up Wellington's runway, at 8 m/s. */
function taxiing(): Aircraft {
  const now = Date.now();

  return {
    hex: "c81e30",
    callsign: "ANZ456",
    registration: "ZK-OXC",
    type: "A320",
    category: "A3",
    route: null,
    fixes: [
      [1751180, 5422800, null, now - 60_000, 8, 4, 0],
      [1751214, 5423280, null, now, 8, 4, 0],
    ],
  };
}

/**
 * A Kāpiti Line train standing half way through the first Tawa tunnel, for
 * the last two minutes: trains are drawn a minute behind.
 */
function underground(): Train {
  const now = Date.now();
  const at: [number, number] = [1751499.7, 5432185.3];

  return {
    id: "4001",
    line: "KPL",
    direction: 0,
    position: at,
    bearing: 30,
    time: now,
    trail: [
      [...at, now - 120_000],
      [...at, now - 60_000],
      [...at, now],
    ],
  };
}

let scene: Awaited<ReturnType<typeof renderScene>> | undefined;

afterEach(async () => {
  stop();
  setCut(false);
  setMapView(false);
  await scene?.unmount();
  scene = undefined;
  history.replaceState(null, "", "/");
});

/** The scene, once its tiles and networks have loaded. */
async function settled(time: Date, aircraft: Aircraft[] = []) {
  scene = await renderScene(time, aircraft);
  const { drawn, until } = scene;

  await until(
    () =>
      // In view of the camera, not just loaded.
      drawn("buildings")[0]?.children.some(shown) &&
      drawn("trees")[0]?.children.length > 0 &&
      drawn("train FP Close").length > 0 &&
      drawn("buses Close").length > 0 &&
      drawn("cars").length > 0 &&
      drawn("lakes").length > 0 &&
      drawn("rivers").length > 0 &&
      drawn("airfield lights").length > 0 &&
      drawn("cable cars").length > 0 &&
      drawn("container crane").length === 2 &&
      drawn("container yard").length > 0 &&
      drawn("wind turbines").length > 0 &&
      drawn("lighthouse").length === 4
  );

  return scene;
}

function sun(drawn: (name: string) => unknown[]) {
  const [light] = drawn("sun");

  if (!(light instanceof DirectionalLight)) throw new Error("no sun");

  return light;
}

/** Runs `frames` frames of the scene. */
async function frames(count: number) {
  let n = 0;
  await scene!.until(() => ++n >= count);
}

/** From the followed vehicle, where it's drawn now, to the camera. */
function offset(camera: PerspectiveCamera) {
  return camera.position
    .clone()
    .sub(new Vector3(subject.x, subject.y, subject.z));
}

/**
 * How many lights a light sprite draws: none before its layer's mounted,
 * which on a slow machine can be a while after the scene is.
 */
function lit(drawn: (name: string) => unknown[], name: string) {
  const [sprite] = drawn(name);

  if (!(sprite instanceof Sprite)) return 0;

  return shown(sprite) ? sprite.count : 0;
}

// Each mounts the whole scene and waits for its tiles.
describe("the scene", { timeout: 30_000 }, () => {
  it("draws every layer", async () => {
    const { scene: root, drawn } = await settled(NOON);
    expect(drawnAssets.Buildings).toBeGreaterThan(0);
    expect(drawnAssets.Trees).toBeGreaterThan(0);

    for (const name of [
      "sun",
      "terrain",
      "ocean",
      "lakes",
      "ponds",
      "rivers",
      "South Island",
      "Tararua Range",
      "buildings",
      "trees",
      "container yard",
      "obstruction lights",
      "airfield lights",
      "roads",
      "cars",
      "headlights",
      "tail lights",
      "railway track",
      "level crossing decks",
      "level crossing masts",
      "level crossing lamps",
      "rail tunnels",
      "road tunnels",
      "tunnel cutaway",
      "train FP Close",
      "cable cars",
      "cable car tunnels",
      "buses Close",
      "ships",
      "jets",
      "turboprops",
      "helicopters",
    ]) {
      expect(drawn(name), name).not.toHaveLength(0);
    }

    // Without indirect draws each of the two turbine models has a camera
    // mesh and a separate blade mesh for the live shadow map.
    expect(drawn("wind turbines")).toHaveLength(1);
    const turbines = drawn("wind turbines")[0].children;
    expect(turbines.filter((m) => m.layers.isEnabled(0))).toHaveLength(2);
    expect(
      turbines.filter((m) => m.layers.isEnabled(LIVE_SHADOW_LAYER))
    ).toHaveLength(2);

    // Kaukau and Mt Victoria.
    expect(drawn("lattice tower")).toHaveLength(2);
    expect(drawn("container crane")).toHaveLength(2);
    expect(drawn("lighthouse")).toHaveLength(4);

    // The sky and the haze over everything.
    expect(root).toMatchObject({
      backgroundNode: expect.anything(),
      fogNode: expect.anything(),
    });

    // Near the camera, over Te Aro, the road and rail are laid.
    await scene!.until(
      () =>
        drawn("roads")[0].children.length > 0 &&
        drawn("railway track")[0].children.length > 0
    );
  });

  it("keeps the lights off by day", async () => {
    const { drawn } = await settled(NOON);

    expect(sun(drawn).intensity).toBeGreaterThan(1);
    expect(drawn("airfield lights").filter(shown)).toHaveLength(0);
    expect(drawn("obstruction lights").filter(shown)).toHaveLength(0);
    expect(drawn("lighthouse light").filter(shown)).toHaveLength(0);
    expect(drawn("window lights").filter(shown)).toHaveLength(0);
  });

  it("lights up at night", async () => {
    const { drawn, until } = await settled(MIDNIGHT);
    await until(() => drawn("window lights").some(shown));

    // Moonlight.
    expect(sun(drawn).intensity).toBeLessThan(0.5);
    expect(drawn("airfield lights").filter(shown)).toHaveLength(1);
    // Regional beacons and the detail tiles' crane lights.
    expect(drawn("obstruction lights").filter(shown)).toHaveLength(2);
    // Pencarrow's upper light is long out of use.
    expect(drawn("lighthouse light").filter(shown)).toHaveLength(3);
  });

  it("keeps city lights while both directional shadow fits are idle on a moonless night", async () => {
    const { drawn, state, until } = await settled(
      new Date("2026-11-10T10:30:00Z")
    );

    await until(() => drawn("window lights").some(shown));

    expect(sun(drawn).intensity).toBe(0);
    const { jobs } = scheduleFor(state().camera).inspect();
    expect(jobs.near.counts).toEqual({});
    expect(jobs.mid.counts).toEqual({});
  });

  it("flies with only its strobes by day, all its lights at night", async () => {
    const day = await renderScene(NOON, [cruising()]);
    await day.until(() => lit(day.drawn, "aircraft lights") > 0);
    const strobes = lit(day.drawn, "aircraft lights");
    await day.unmount();

    scene = await renderScene(MIDNIGHT, [cruising()]);
    const { drawn, until } = scene;
    await until(() => lit(drawn, "aircraft lights") > 0);

    expect(strobes).toBe(2);
    expect(lit(drawn, "aircraft lights")).toBeGreaterThan(strobes);
  });

  it("uses the new eye and lens on the first draw of a follow cut", async () => {
    const { state, until } = await settled(NOON, [cruising()]);
    await until(() => getSnapshot().counts.plane > 0);
    const { camera, size } = state();
    const previous = camera.position.clone();
    const schedule = scheduleFor(camera);
    const cuts = schedule.inspect().jobs.near.counts.cut ?? 0;

    setCut(true);
    await act(async () => follow("plane"));
    // The subject can arrive asynchronously. Stop on the very first frame
    // the rig places the camera over the harbour, before a second selection.
    await until(() => camera.position.distanceTo(previous) > 1000);

    expect(treeViewer.value).toEqual(camera.position);
    expect(modelled.from.value).toEqual(camera.position);
    expect(pixelAngle.value).toBeCloseTo(
      2 / (camera.projectionMatrix.elements[5] * size.height),
      10
    );
    const { frame, jobs } = schedule.inspect();
    expect(jobs.near.counts.cut).toBe(cuts + 1);
    expect(jobs.near.last).toBe(frame);
  });

  it("looks around a followed plane by hand, then lets go", async () => {
    scene = await renderScene(NOON, [cruising()]);
    const { state } = scene;
    await scene.until(() => getSnapshot().counts.plane > 0);

    setCut(true);
    await act(async () => follow("plane"));
    await frames(30);

    const { camera, controls: c, gl } = state();

    if (!(camera instanceof PerspectiveCamera)) throw new Error("no camera");

    if (!(c instanceof CameraControlsImpl)) throw new Error("no controls");

    const shot = offset(camera).length();

    // The rig has the camera, not the hand.
    expect(c.enabled).toBe(false);
    expect(shot).toBeLessThan(300);

    // A click on the map (shutting a panel, say) isn't a hand on the
    // camera: the rig keeps it.
    const press = (type: string, target: EventTarget) =>
      target.dispatchEvent(
        new PointerEvent(type, {
          pointerId: 1,
          button: 0,
          clientX: 10,
          clientY: 10,
          bubbles: true,
        })
      );

    press("pointerdown", gl.domElement);
    press("pointerup", window);
    await frames(30);

    expect(c.enabled).toBe(false);
    expect(offset(camera).length()).toBeCloseTo(shot, -1);

    // Zooming out keeps following it, and leaves the camera there.
    gl.domElement.dispatchEvent(
      new WheelEvent("wheel", { deltaY: 400, bubbles: true, cancelable: true })
    );
    await frames(120);

    expect(getSnapshot().following?.category).toBe("plane");
    expect(c.enabled).toBe(true);
    // It can be looked up at from below.
    expect(c.maxPolarAngle).toBeGreaterThan(Math.PI / 2);
    const zoomed = offset(camera);
    expect(zoomed.length()).toBeGreaterThan(shot * 1.2);

    // Carried along with it, at 200 m/s, still where the hand left it.
    await frames(60);
    expect(offset(camera).distanceTo(zoomed)).toBeLessThan(5);

    // Esc hands the camera back to the orbit.
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await frames(2);

    expect(getSnapshot().following).toBeNull();
    expect(c.enabled).toBe(true);
    expect(c.maxPolarAngle).toBe(Math.PI / 2);
    // Down from its cruise, under the cloud.
    expect(camera.position.y).toBeLessThan(UNDER_DECK + 0.01);
    expect(c.getTarget(new Vector3()).y).toBeLessThan(camera.position.y);
  });

  it("cuts the ground away round a train followed through a tunnel", async () => {
    scene = await renderScene(NOON, [], [underground()]);
    const { drawn, until, state } = scene;
    await until(() => getSnapshot().counts.train > 0);

    const [cut] = drawn("tunnel cutaway");

    // Shut, with nothing followed.
    expect(cut.scale.x).toBe(0);

    setCut(true);
    await act(async () => follow("train"));
    await frames(60);

    const { camera } = state();

    // Open round its middle, past both its ends, with a floor under the
    // track and its top over the roofs.
    expect(cut.scale.x).toBeGreaterThan(subject.length / 2);
    expect(cut.position.x).toBeCloseTo(subject.x, 3);
    expect(cut.position.z).toBeCloseTo(subject.z, 3);
    expect(cut.position.y).toBeLessThan(subject.y);
    expect(cut.position.y + cut.scale.y).toBeGreaterThan(subject.y + 4);

    // The camera's up on the hill over the tunnel, clear of its trees,
    // looking down through it.
    expect(camera.position.y - subject.y).toBeGreaterThan(50);

    // Let go of, it closes up.
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await frames(60);

    expect(getSnapshot().following).toBeNull();
    expect(cut.scale.x).toBe(0);
  });

  it("follows a cable car into its tunnel, cut away up the line's grade", async () => {
    scene = await renderScene(NOON);
    const { drawn, until } = scene;
    await until(() => getSnapshot().counts.cablecar === 2);

    const [cut] = drawn("tunnel cutaway");

    // Waiting at Lambton Quay for its first run, in the bottom tunnel.
    setCut(true);
    await act(async () =>
      followVehicle({ category: "cablecar", id: "2", label: "Cable car" })
    );
    await frames(60);

    expect(subject.length).toBe(10.5);
    expect(cut.scale.x).toBeGreaterThan(subject.length / 2);
    expect(cut.position.x).toBeCloseTo(subject.x, 3);
    expect(cut.position.z).toBeCloseTo(subject.z, 3);

    // Facing up the line, toward Kelburn, where it goes next: about 1 in
    // 5. The cut's floor climbs with it.
    expect(subject.grade).toBeGreaterThan(0.1);
    expect(subject.grade).toBeLessThan(0.3);

    const ahead = new Vector3(
      Math.sin(subject.heading),
      0,
      -Math.cos(subject.heading)
    );

    const floorAt = (way: number) =>
      new Vector3(ahead.x * way, 0, ahead.z * way).applyMatrix4(cut.matrix).y;

    expect(floorAt(1) - floorAt(-1)).toBeCloseTo(
      2 * cut.scale.x * subject.grade,
      3
    );
  });

  it("hands back from a shot on the ground stepped back far enough to turn", async () => {
    scene = await renderScene(NOON, [taxiing()]);
    await scene.until(() => getSnapshot().counts.plane > 0);

    setCut(true);
    await act(async () => follow("plane"));
    await frames(30);

    const { camera, controls: c } = scene.state();

    if (!(camera instanceof PerspectiveCamera)) throw new Error("no camera");

    if (!(c instanceof CameraControlsImpl)) throw new Error("no controls");
    const looking = camera.getWorldDirection(new Vector3());

    // The rig's shot is close in, a couple of lengths off.
    expect(offset(camera).length()).toBeLessThan(300);

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await frames(2);

    // Orbiting the ground it looked at, from far enough off to turn about
    // it rather than spin on the spot, looking the same way.
    const target = c.getTarget(new Vector3());

    expect(getSnapshot().following).toBeNull();
    expect(target.distanceTo(camera.position)).toBeGreaterThan(599);
    expect(
      target.clone().sub(camera.position).normalize().dot(looking)
    ).toBeGreaterThan(0.99);
  });

  it("turns the view a fraction of the controls' speed, by mouse or finger", async () => {
    scene = await renderScene(NOON);
    await frames(5);
    const { controls: c, gl } = scene.state();

    if (!(c instanceof CameraControlsImpl)) throw new Error("no controls");
    const element = gl.domElement;
    element.getBoundingClientRect = () => new DOMRect(0, 0, 400, 800);

    const drag = async (pointerType: string) => {
      const before = c.azimuthAngle;

      const pointer = (type: string, target: EventTarget, clientX: number) =>
        target.dispatchEvent(
          new PointerEvent(type, {
            pointerId: 1,
            pointerType,
            isPrimary: true,
            button: 0,
            buttons: 1,
            clientX,
            clientY: 400,
            bubbles: true,
          })
        );

      pointer("pointerdown", element, 100);

      for (let x = 110; x <= 200; x += 10) {
        pointer("pointermove", document, x);
        await frames(1);
      }

      pointer("pointerup", document, 200);
      await frames(60);

      return Math.abs(c.azimuthAngle - before);
    };

    const mouse = await drag("mouse");
    const finger = await drag("touch");

    // A hundred pixels of a view 800 high is an eighth of a turn to the
    // controls: a fifth of that by mouse, two fifths by finger.
    expect(mouse).toBeCloseTo((Math.PI / 4) * 0.2, 2);
    expect(finger / mouse).toBeCloseTo(2, 1);
  });

  it("shares the camera and focus after both have held still for three seconds", async () => {
    history.replaceState({ key: "scene" }, "", "/?wind=8,340#city");
    const length = history.length;
    scene = await renderScene(NOON);
    const { frame, state } = scene;
    const { camera, controls: c } = state();

    if (!(c instanceof CameraControlsImpl)) throw new Error("no controls");
    const start = camera.position.clone();
    const focus = c.getTarget(new Vector3());
    const cam = () => new URL(location.href).searchParams.get("cam");

    await frame(6);
    expect(cam()).toBeNull();

    setCut(true);
    goTo(SHOTS[1]);
    await frames(2);
    await frame(2);
    expect(cam()).toBeNull();

    // Just the focus moves, restarting the wait.
    const p = camera.position.clone();
    const t = c.getTarget(new Vector3());
    c.setLookAt(p.x, p.y, p.z, t.x + 10, t.y, t.z, false);
    await frames(2);
    await frame(2);
    expect(cam()).toBeNull();
    await frame(1);
    expect(cam()).toBe("1753400,5423500,450,1756250,5430925,30");
    expect(history.length).toBe(length);
    expect(history.state).toEqual({ key: "scene" });
    expect(new URL(location.href).searchParams.get("wind")).toBe("8,340");
    expect(location.hash).toBe("#city");

    c.setLookAt(start.x, start.y, start.z, focus.x, focus.y, focus.z, false);
    await frames(2);
    await frame(3);
    expect(cam()).toBeNull();

    // A trackpad pinch can leave both the position and focus at the start.
    c.zoomTo(1.75);
    await frames(2);
    await frame(3);
    expect(cam()).not.toBeNull();
    expect(new URL(location.href).searchParams.get("zoom")).toBe("1.75");
    c.zoomTo(1);
    await frames(2);
    await frame(3);
    expect(cam()).toBeNull();
    expect(new URL(location.href).searchParams.has("zoom")).toBe(false);
  });

  it("walks the way it faces from the keyboard, and turns", async () => {
    scene = await renderScene(NOON);
    await frames(5);
    const { camera } = scene.state();

    const key = (type: string, code: string, target: EventTarget = window) =>
      target.dispatchEvent(
        new KeyboardEvent(type, { code, bubbles: true, cancelable: true })
      );

    /** Which way it's facing across the ground, and how far it's turned left. */
    const facing = () =>
      camera.getWorldDirection(new Vector3()).setY(0).normalize();

    const heading = () => Math.atan2(-facing().x, -facing().z);

    // Forward, along the ground.
    const ahead = facing();
    let from = camera.position.clone();
    key("keydown", "KeyW");
    await frames(30);
    key("keyup", "KeyW");
    await frames(30);
    const forward = camera.position.clone().sub(from).setY(0);

    expect(forward.length()).toBeGreaterThan(100);
    expect(forward.normalize().dot(ahead)).toBeGreaterThan(0.99);

    // Right, with the arrow.
    from = camera.position.clone();
    key("keydown", "ArrowRight");
    await frames(30);
    key("keyup", "ArrowRight");
    await frames(30);
    const right = camera.position.clone().sub(from).setY(0).normalize();

    expect(right.dot(new Vector3(-ahead.z, 0, ahead.x))).toBeGreaterThan(0.99);

    // Q turns left.
    const before = heading();
    key("keydown", "KeyQ");
    await frames(30);
    key("keyup", "KeyQ");
    await frames(60);

    expect(heading() - before).toBeGreaterThan(0.2);

    // Not while typing.
    const input = document.createElement("input");
    document.body.append(input);
    from = camera.position.clone();
    key("keydown", "KeyW", input);
    await frames(30);
    key("keyup", "KeyW", input);
    input.remove();

    expect(camera.position.distanceTo(from)).toBeLessThan(1e-6);
  });

  it("opens a shared map at its saved position and focus", async () => {
    const view = [
      1746479.39, 5428525.29, 387.24, 1746415.32, 5428735.07, 182.58,
    ];

    history.replaceState(null, "", "/?map&zoom=1.75&cam=" + view.join(","));
    setMapView(true);
    scene = await renderScene(NOON);
    await frames(5);
    expect(currentView()?.map((n) => Number(n.toFixed(2)))).toEqual(view);
    expect(scene.state().camera.zoom).toBe(1.75);
  });

  it("goes up to the map view and back, panned by the mouse at the edge", async () => {
    scene = await renderScene(NOON);
    await frames(5);
    const { camera, controls: c, gl } = scene.state();

    if (!(c instanceof CameraControlsImpl)) throw new Error("no controls");
    const { ACTION } = CameraControlsImpl;
    const element = gl.domElement;

    // happy-dom lays nothing out: the map's 1000 × 600, for the scene's own
    // handlers and the controls' zoom to the mouse alike.
    element.getBoundingClientRect = () => new DOMRect(0, 0, 1000, 600);

    // It re-renders the scene, without its clouds.
    const key = (code: string) =>
      act(() => {
        window.dispatchEvent(
          new KeyboardEvent("keydown", {
            code,
            bubbles: true,
            cancelable: true,
          })
        );
      });

    const mouse = (type: string, clientX: number, clientY: number) =>
      element.dispatchEvent(
        new PointerEvent(type, {
          pointerType: "mouse",
          clientX,
          clientY,
          bubbles: true,
        })
      );

    setCut(true);
    await key("KeyM");
    await frames(5);

    // High over the ground it was looking at, facing north, at the map's
    // angle, and every drag pans.
    const target = c.getTarget(new Vector3());

    expect(getMapView()).toBe(true);
    expect(camera.position.x - target.x).toBeCloseTo(0, 0);
    expect(camera.position.z).toBeGreaterThan(target.z);
    expect(c.polarAngle).toBeCloseTo(MAP_POLAR_ANGLE, 2);
    expect(c.distance).toBeCloseTo(MAP_DISTANCE, -1);
    expect(c.mouseButtons.left).toBe(ACTION.TRUCK);

    // The mouse at the right edge pans east, and says so.
    mouse("pointermove", 999, 300);
    await frames(30);
    const moved = c.getTarget(new Vector3()).sub(target);

    expect(element.style.cursor).toBe("e-resize");
    expect(moved.x).toBeGreaterThan(100);
    expect(Math.abs(moved.z)).toBeLessThan(moved.x * 0.05);
    expect(c.polarAngle).toBeCloseTo(MAP_POLAR_ANGLE, 2);

    // Off the map, it stops (but for the controls' smoothing).
    mouse("pointerleave", 1200, 300);
    await frames(30);
    const stopped = c.getTarget(new Vector3());
    await frames(30);

    expect(c.getTarget(new Vector3()).distanceTo(stopped)).toBeLessThan(5);

    // Zooming in close, toward the mouse, at the same angle.
    for (let i = 0; i < 12; i++) {
      const wheel = new WheelEvent("wheel", {
        deltaY: -2000,
        bubbles: true,
        cancelable: true,
      });

      // happy-dom's wheel events have no position.
      Object.defineProperties(wheel, {
        clientX: { value: 700 },
        clientY: { value: 300 },
      });

      element.dispatchEvent(wheel);
      await frames(1);
    }

    await frames(20);
    const zoomed = c.getTarget(new Vector3());

    expect(c.distance).toBeLessThan(MAP_ZOOM[0] * 1.1);
    expect(c.polarAngle).toBeCloseTo(MAP_POLAR_ANGLE, 2);
    // Toward the right of the view: east.
    expect(zoomed.x).toBeGreaterThan(stopped.x + 100);

    await frames(80);
    await scene.frame(3);
    const params = new URL(location.href).searchParams;
    expect(params.has("map")).toBe(true);
    expect(params.get("cam")?.split(",").map(Number)).toEqual(
      currentView()?.map((n) => Number(n.toFixed(2)))
    );

    // Again, and it's back down to orbiting.
    await key("KeyM");
    await frames(5);

    expect(getMapView()).toBe(false);
    // Under the cloud the map view hid.
    expect(camera.position.y).toBeLessThan(UNDER_DECK + 0.01);
    expect(c.mouseButtons.left).toBe(ACTION.ROTATE);
    expect(c.maxDistance).toBe(14000);
    await scene.frame(3);
    expect(new URL(location.href).searchParams.has("map")).toBe(false);
  });
});
