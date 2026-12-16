// @vitest-environment happy-dom
import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React, { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setSceneTime } from "../../src/components/scene/clock";
import { SceneControls } from "../../src/components/scene/controls/SceneControls";
import { drawnAssets, sampleFrame } from "../../src/components/scene/sceneInfo";
import {
  type Candidate,
  type Category,
  getSnapshot,
  setCut,
  stop,
  useFollowCandidates,
} from "../../src/components/scene/follow/store";
import { connectCamera, SHOTS } from "../../src/components/scene/shots/shots";
import { getMapView, setMapView } from "../../src/components/scene/mapView";
import {
  DEFAULT_F_NUMBER,
  getFNumber,
  setFNumber,
} from "../../src/components/scene/lens";

// The scene's controls: the toolbar's panels for places, following and
// the camera, the time-travel button and the pills while following or
// replaying.

/** What a layer lists to follow, as it would while it's drawn. */
function Layer({ category, list }: { category: Category; list: Candidate[] }) {
  useFollowCandidates(category, list);

  return null;
}

const bus = (id: string): Candidate => ({
  id,
  label: `Bus ${id}`,
  moving: true,
});

/** The controls over a scene with two buses and a train, clouds on. */
function Controls({
  onClouds = () => {},
  onWind = () => {},
}: {
  onClouds?: (on: boolean) => void;
  onWind?: (on: boolean) => void;
}) {
  const [clouds, setClouds] = useState(true);
  const [wind, setWind] = useState(false);

  return (
    <>
      <Layer category="bus" list={[bus("2158"), bus("2777")]} />
      <Layer
        category="train"
        list={[{ id: "FP4123", label: "Kāpiti FP4123", moving: true }]}
      />
      <SceneControls
        clouds={clouds}
        onCloudsChange={(on) => {
          setClouds(on);
          onClouds(on);
        }}
        wind={wind}
        onWindChange={(on) => {
          setWind(on);
          onWind(on);
        }}
      />
    </>
  );
}

const setup = (element: React.ReactElement = <Controls />) => {
  // The drawer passes touches through to the scene, and the controls'
  // stylesheet takes them back for the bar: stylesheets aren't loaded here,
  // so user-event would think the bar can't be clicked.
  const user = userEvent.setup({ pointerEventsCheck: 0 });

  return { user, ...render(element) };
};

/** Opens the toolbar's panel for `name`, and returns it. */
async function open(user: ReturnType<typeof userEvent.setup>, name: string) {
  const toolbar = screen.getByRole("toolbar", { name: "Map" });

  await user.click(within(toolbar).getByRole("button", { name }));

  return screen.findByRole("dialog");
}

beforeEach(() => {
  history.replaceState(null, "", "/");
});

afterEach(() => {
  cleanup();
  stop();
  setCut(false);
  setSceneTime(null);
  setMapView(false);
  setFNumber(DEFAULT_F_NUMBER);
});

describe("the scene's controls", () => {
  it("have the map toolbar with time travel and scene info", () => {
    setup();

    const toolbar = screen.getByRole("toolbar", { name: "Map" });

    expect(
      within(toolbar)
        .getAllByRole("button")
        .map((b) => b.getAttribute("aria-label"))
    ).toEqual([
      "Map view",
      "Clouds and rain",
      "Wind",
      "Places",
      "Follow transport",
      "Camera",
      "Scene info",
      "Time travel",
    ]);
  });

  it("samples frame times and asset counts only while info is on", async () => {
    const { user } = setup();
    const info = screen.getByRole("button", { name: "Scene info" });
    expect(sampleFrame).toBeNull();
    await user.click(info);
    const panel = screen.getByRole("region", { name: "Scene info" });
    expect(info.getAttribute("aria-pressed")).toBe("true");

    act(() => {
      drawnAssets.Trees = 12345;
      sampleFrame?.(2, 50);

      for (let i = 0; i < 11; i++) sampleFrame?.(0.05, 4);
      drawnAssets.Trees = 0;
    });

    expect(panel.textContent).toContain("FPS20");
    expect(panel.textContent).toContain("Frame50.0 ms");
    expect(panel.textContent).toContain("CPU draw4.0 ms");
    expect(panel.textContent).toContain("Trees12,345");
    await user.click(info);
    expect(info.getAttribute("aria-pressed")).toBe("false");
    expect(panel.isConnected).toBe(false);
    expect(sampleFrame).toBeNull();
  });

  it("turn the clouds and rain off and on from the toolbar", async () => {
    const onClouds = vi.fn();
    const { user } = setup(<Controls onClouds={onClouds} />);
    const toolbar = screen.getByRole("toolbar", { name: "Map" });

    const clouds = within(toolbar).getByRole("button", {
      name: "Clouds and rain",
    });

    expect(clouds.getAttribute("aria-pressed")).toBe("true");
    await user.click(clouds);
    expect(onClouds).toHaveBeenLastCalledWith(false);
    expect(clouds.getAttribute("aria-pressed")).toBe("false");

    await user.click(clouds);
    expect(onClouds).toHaveBeenLastCalledWith(true);
    expect(clouds.getAttribute("aria-pressed")).toBe("true");
  });

  it("show the wind and hide it again from the toolbar, off to begin with", async () => {
    const onWind = vi.fn();
    const { user } = setup(<Controls onWind={onWind} />);
    const toolbar = screen.getByRole("toolbar", { name: "Map" });
    const wind = within(toolbar).getByRole("button", { name: "Wind" });

    expect(wind.getAttribute("aria-pressed")).toBe("false");
    await user.click(wind);
    expect(onWind).toHaveBeenLastCalledWith(true);
    expect(wind.getAttribute("aria-pressed")).toBe("true");

    await user.click(wind);
    expect(onWind).toHaveBeenLastCalledWith(false);
    expect(wind.getAttribute("aria-pressed")).toBe("false");
  });

  it("switch the map view on and off, showing which it's in", async () => {
    const { user } = setup();
    const toolbar = screen.getByRole("toolbar", { name: "Map" });
    const map = within(toolbar).getByRole("button", { name: "Map view" });

    expect(map.getAttribute("aria-pressed")).toBe("false");
    await user.click(map);
    expect(getMapView()).toBe(true);
    expect(map.getAttribute("aria-pressed")).toBe("true");

    // Or from the keyboard, in the scene: the button keeps up.
    act(() => setMapView(false));
    expect(map.getAttribute("aria-pressed")).toBe("false");
  });

  describe("camera", () => {
    it("pick whether the camera flies or cuts, one or the other", async () => {
      const { user } = setup();
      const panel = await open(user, "Camera");
      const moves = within(panel).getByRole("group", { name: "Camera moves" });
      const cut = within(moves).getByRole("button", { name: "Cut" });
      const fly = within(moves).getByRole("button", { name: "Fly" });

      expect(fly.getAttribute("aria-pressed")).toBe("true");

      await user.click(cut);
      expect(getSnapshot().cut).toBe(true);
      expect(cut.getAttribute("aria-pressed")).toBe("true");

      // Pressing it again leaves it pressed.
      await user.click(cut);
      expect(getSnapshot().cut).toBe(true);

      await user.click(fly);
      expect(getSnapshot().cut).toBe(false);
    });

    it("open the aperture for more blur or stop it down for less", async () => {
      const { user } = setup();
      const panel = await open(user, "Camera");
      const aperture = within(panel).getByRole("slider", { name: "Aperture" });

      expect(getFNumber()).toBe(DEFAULT_F_NUMBER);
      expect(panel.textContent).toContain("f/4");

      // A third of a stop wider, then all the way each way.
      aperture.focus();
      await user.keyboard("{ArrowRight}");
      expect(getFNumber()).toBe(3.5);
      await user.keyboard("{End}");
      expect(getFNumber()).toBe(1);
      await user.keyboard("{Home}");
      expect(getFNumber()).toBe(22);
      expect(panel.textContent).toContain("f/22");
    });

    it("say how to pick what to orbit and focus on, there being no slider for it", async () => {
      const { user } = setup();
      const panel = await open(user, "Camera");

      expect(within(panel).queryByRole("slider", { name: "Focus" })).toBeNull();
      expect(panel.textContent).toContain("Press and hold on anything");
    });
  });

  describe("following", () => {
    it("counts what there is of each kind, and can't follow what isn't", async () => {
      const { user } = setup();
      const panel = await open(user, "Follow transport");

      const row = (name: string) =>
        within(panel).getByRole("button", { name: new RegExp(name) });

      expect(row("Buses").textContent).toContain("2");
      expect(row("Trains").textContent).toContain("1");
      expect(row("Ships").hasAttribute("disabled")).toBe(true);
      expect(row("Aircraft").hasAttribute("disabled")).toBe(true);
    });

    it("follows one of a kind at random, moves on to the next, and stops", async () => {
      const { user } = setup();
      const panel = await open(user, "Follow transport");

      // First the kind, then one of them.
      await user.click(within(panel).getByRole("button", { name: /Buses/ }));
      await user.click(
        within(panel).getByRole("button", { name: "Lucky dip" })
      );

      const first = getSnapshot().following;

      expect(first?.category).toBe("bus");
      expect(
        within(panel)
          .getByRole("button", { name: first?.label, pressed: true })
          .getAttribute("aria-pressed")
      ).toBe("true");

      await user.click(within(panel).getByRole("button", { name: "Next" }));

      const second = getSnapshot().following;

      expect([first?.id, second?.id].sort()).toEqual(["2158", "2777"]);

      // The pill in the bar says what, and lets go.
      const stopping = screen.getByRole("button", { name: "Stop following" });

      expect(stopping.parentElement?.textContent).toContain(second?.label);
      await user.click(stopping);

      expect(getSnapshot().following).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Stop following" })
      ).toBeNull();
    });

    it("follows the one picked from a kind's list, and goes back to the kinds", async () => {
      const { user } = setup();
      const panel = await open(user, "Follow transport");

      await user.click(within(panel).getByRole("button", { name: /Buses/ }));

      const list = within(panel).getByRole("list", { name: "Buses" });
      const [, second] = within(list).getAllByRole("button");

      await user.click(second);

      expect(getSnapshot().following?.label).toBe(second.textContent);
      expect(second.getAttribute("aria-pressed")).toBe("true");

      await user.click(
        within(panel).getByRole("button", { name: "All kinds of transport" })
      );

      expect(
        within(panel)
          .getByRole("button", { name: /Buses/ })
          .getAttribute("aria-pressed")
      ).toBe("true");
    });
  });

  describe("places", () => {
    it("send the camera to the one picked", async () => {
      const went = vi.fn();
      const disconnect = connectCamera(() => null, went);
      const { user } = setup();

      try {
        const panel = await open(user, "Places");

        const button = within(panel).getByRole("button", { name: "Airport" });

        expect(within(panel).getAllByRole("listitem")).toHaveLength(
          SHOTS.length
        );

        await user.click(button);

        const airport = SHOTS.find(({ id }) => id === "airport");

        expect(went).toHaveBeenCalledWith(airport?.view);
        expect(button.getAttribute("aria-pressed")).toBe("true");
      } finally {
        disconnect();
      }
    });
  });

  it("shut an open panel on a press outside it, without the scene seeing the press", async () => {
    const pressed = vi.fn();

    const { user } = setup(
      <>
        <div data-testid="scene" onPointerDown={pressed} />
        <Controls />
      </>
    );

    const scene = screen.getByTestId("scene");
    const native = vi.fn();

    scene.addEventListener("pointerdown", native, { capture: true });

    await open(user, "Places");
    await user.click(scene);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(native).not.toHaveBeenCalled();
    expect(pressed).not.toHaveBeenCalled();

    // With the panel shut, the scene has its presses back.
    await user.click(scene);
    expect(native).toHaveBeenCalledOnce();
    expect(pressed).toHaveBeenCalledOnce();
  });

  it("open and close the time-travel drawer", async () => {
    const { user } = setup();
    const button = screen.getByRole("button", { name: "Time travel" });

    expect(button.getAttribute("aria-expanded")).toBe("false");
    await user.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    await user.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("false");
  });

  it("say when the scene's replaying, and take it back to live", async () => {
    const { user } = setup();

    expect(screen.queryByRole("button", { name: /Back to live/ })).toBeNull();

    act(() => setSceneTime(Date.parse("2026-11-01T07:30:00+13:00")));

    const back = await screen.findByRole("button", { name: /Back to live/ });

    expect(back.parentElement?.textContent).toContain("Sun, 1 Nov, 7:30 am");

    await user.click(back);

    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /Back to live/ })).toBeNull()
    );
  });
});
