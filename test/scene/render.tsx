import { brotliDecompressSync } from "node:zlib";
import { brotliPath } from "../../next.config";

import { prepareBuildingTile } from "../../scripts/buildings/prepare";
import { readFile } from "node:fs/promises";
import { RootState, useFrame, useThree } from "@react-three/fiber";
import ReactThreeTestRenderer from "@react-three/test-renderer";
import { http, HttpResponse } from "msw/http";
import { ImageLoader, Object3D, WebGPURenderer } from "three/webgpu";
import { vi } from "vitest";
import type { Aircraft } from "../../src/lib/flights";
import type { Train } from "../../src/lib/trains";
import { STALE } from "../../src/lib/traffic";
import {
  answer,
  type TileAnswer,
  type TileRequest,
} from "../../src/components/scene/buildings/decode";
import { loadManifest } from "../../src/components/scene/terrain/manifest";
import type { Conditions } from "../../src/components/scene/weather";
import {
  CAMERA,
  LAYERS,
  Scene,
} from "../../src/components/scene/WellingtonScene";
import { server } from "../msw";

const encoded = new RegExp("^/" + brotliPath.source + "$");

/** happy-dom's page: the scene's relative URLs resolve against it. */
const ORIGIN = "http://localhost:3000";

/** A fair-weather northerly, as the scene has before the forecast arrives. */
const FAIR: Conditions = {
  time: new Date(0).toISOString(),
  cloudCover: 0.35,
  cloudBase: 900,
  visibility: 30000,
  humidity: 0.7,
  precipitation: 0,
  wind: { speed: 7, direction: 340 },
  windAloft: { speed: 10, direction: 340 },
};

/**
 * The terrain worker stays idle. Run the building decoder on this thread.
 */
class StandInWorker extends EventTarget {
  onmessage: ((event: { data: TileAnswer }) => void) | null = null;
  private readonly buildings: boolean;

  constructor(url: URL | string) {
    super();
    this.buildings = String(url).includes("buildings/tileWorker");
  }

  postMessage(request: TileRequest) {
    if (!this.buildings) return;

    void answer(request).then(({ message }) =>
      this.onmessage?.({ data: message })
    );
  }

  terminate() {
    this.onmessage = null;
  }
}

/**
 * The site as the scene sees it: the data and tiles in public/, read from
 * disk, and the live APIs with nothing moving but `aircraft` and `trains`.
 */
function serve(aircraft: Aircraft[], trains: Train[]) {
  // Exercise preparation on the checked-in inputs, even on a clean checkout.
  // WIN1 still matches the unchanged vertex order of these survey fixtures.
  const survey = readFile("public/buildings/manifest.json", "utf8").then(
    JSON.parse
  );

  server.use(
    http.get(`${ORIGIN}/api/flights`, () =>
      HttpResponse.json({ time: Date.now(), aircraft })
    ),
    http.get(`${ORIGIN}/api/vessels`, () =>
      HttpResponse.json({ time: Date.now(), vessels: [] })
    ),
    http.get(`${ORIGIN}/api/trains`, () =>
      HttpResponse.json({ time: Date.now(), trains })
    ),
    http.get(`${ORIGIN}/api/buses`, () =>
      HttpResponse.json({ time: Date.now(), buses: [] })
    ),
    // Long stale: traffic runs at its own speeds.
    http.get(`${ORIGIN}/api/traffic`, () =>
      HttpResponse.json({
        time: Date.now(),
        fetched: Date.now() - 2 * STALE,
        links: {},
        legs: {},
      })
    ),
    // A cable car timetable with no runs: the cars wait at either end, car
    // 2 at Lambton Quay, in the bottom tunnel.
    http.get(`${ORIGIN}/api/cablecar`, () =>
      HttpResponse.json({
        start: "20260101",
        end: "20261231",
        services: {},
        trips: [],
      })
    ),
    // One message sign showing a travel time, the rest blank.
    http.get(`${ORIGIN}/api/signs`, () =>
      HttpResponse.json({
        time: Date.now(),
        fetched: Date.now(),
        messages: { 385: "J'VILLE [jl4]12[nl]WGTN CBD [jl4]19" },
      })
    ),
    // A game at the stadium and a show at the Michael Fowler Centre, on now.
    http.get(`${ORIGIN}/api/events`, () =>
      HttpResponse.json({
        fetched: Date.now(),
        events: [
          {
            venue: "stadium",
            name: "Wellington Phoenix vs Adelaide United",
            kind: "football",
            start: Date.now() - 3_600_000,
            end: Date.now() + 3_600_000,
            guessedEnd: true,
          },
          {
            venue: "michaelFowler",
            name: "NZSO Messiah",
            kind: "classical",
            start: Date.now() - 1_800_000,
            end: Date.now() + 5_400_000,
            guessedEnd: false,
          },
        ],
      })
    ),
    // This headless renderer has no cloud pass. Keep its textures unloaded.
    http.get(
      `${ORIGIN}/clouds/noise.bin`,
      () => new HttpResponse(null, { status: 404 })
    ),
    http.get(`${ORIGIN}/*`, async ({ request }) => {
      // The terrain worker is stubbed. Use the survey grid and its
      // unchanged surface maps so tests can run before the terrain bake.
      const path = decodeURIComponent(new URL(request.url).pathname).replace(
        /^\/terrain-baked\//,
        "/terrain/"
      );

      try {
        if (path.startsWith("/buildings-baked/")) {
          const source = path.replace("/buildings-baked/", "public/buildings/");

          if (path.endsWith("/manifest.json"))
            return HttpResponse.json({
              ...(await survey),
              format: "BLD4",
              compression: "br",
            });
          const file = await readFile(source);

          if (path.endsWith(".bin"))
            return new HttpResponse(
              await prepareBuildingTile(
                new Uint8Array(file).buffer,
                (await survey).encoding
              )
            );

          return new HttpResponse(file);
        }

        const file = await readFile(`public${path}`);

        return new HttpResponse(
          encoded.test(path) ? brotliDecompressSync(file) : file
        );
      } catch {
        return new HttpResponse(null, { status: 404 });
      }
    })
  );
}

/**
 * The renderer, without a GPU: it's never initialised, and drawing,
 * compute and compiling either do nothing. The layers build their objects as they would.
 */
export function createRenderer({
  canvas,
}: {
  canvas: HTMLCanvasElement | OffscreenCanvas;
}) {
  // SAFETY: test-renderer's canvas is the DOM's; WebGPURenderer's parameter
  // is typed against another declaration of OffscreenCanvas.
  const renderer = new WebGPURenderer({ canvas: canvas as HTMLCanvasElement });
  vi.spyOn(renderer, "render").mockImplementation(() => {});
  vi.spyOn(renderer, "clearColor").mockImplementation(() => {});
  vi.spyOn(renderer, "compute").mockImplementation(() => undefined);
  vi.spyOn(renderer, "compileComputeAsync").mockResolvedValue(undefined);
  vi.spyOn(renderer, "compileAsync").mockResolvedValue(undefined);

  return renderer;
}

/**
 * What drawing would do to the scene graph, after everything else in the
 * frame: bring its matrices up to date for the next frame to read (the
 * camera's frustum, for one).
 */
function Drawn() {
  useFrame(({ scene, camera }) => {
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
  }, 100);

  return null;
}

/** The scene's state, once it's mounted. */
interface Probed {
  state?: RootState;
}

/** Hands the scene's state out, for tests to reach its camera and controls. */
function Probe({ into }: { into: Probed }) {
  into.state = useThree();

  return null;
}

/** Whether it's drawn: it and everything above it visible. */
export function shown(object: Object3D) {
  for (let o: Object3D | null = object; o; o = o.parent) {
    if (!o.visible) return false;
  }

  return true;
}

/**
 * The whole scene at `time`, in fair weather, mounted without a Canvas. `drawn(name)` finds
 * what's in it; `until` runs frames while tiles and data arrive; `state` is
 * the scene's, with its camera and controls.
 */
export async function renderScene(
  time: Date,
  aircraft: Aircraft[] = [],
  trains: Train[] = []
) {
  vi.stubGlobal("Worker", StandInWorker);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

  // Images never load in happy-dom; textures get an empty one.
  vi.spyOn(ImageLoader.prototype, "load").mockImplementation((_url, onLoad) => {
    const image = document.createElement("img");
    queueMicrotask(() => onLoad?.(image));

    return image;
  });

  serve(aircraft, trains);
  const index = await loadManifest();
  const probe: Probed = {};

  const renderer = await ReactThreeTestRenderer.create(
    <>
      <Scene index={index} conditions={FAIR} time={time} mobile={false} />
      <Drawn />
      <Probe into={probe} />
    </>,
    { gl: createRenderer, camera: CAMERA }
  );

  // The layers go in one a frame.
  for (let i = 0; i <= LAYERS.length; i++) {
    await renderer.advanceFrames(1, 1 / 60);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  // SAFETY: the root of test-renderer's tree is the THREE.Scene.
  const scene = renderer.scene.instance as Object3D;
  const drawn = (name: string) => scene.getObjectsByProperty("name", name);

  /** Frames, a few ms apart, until `done` (or it gives up). */
  const until = async (done: () => boolean, timeout = 10_000) => {
    const start = Date.now();

    while (Date.now() - start < timeout) {
      await renderer.advanceFrames(1, 1 / 60);

      if (done()) return;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    throw new Error("the scene didn't settle");
  };

  const unmount = async () => {
    await renderer.unmount();
    vi.unstubAllGlobals();
  };

  const state = () => {
    if (!probe.state) throw new Error("the scene isn't mounted");

    return probe.state.get();
  };

  const frame = (delta: number) => renderer.advanceFrames(1, delta);

  return { scene, drawn, until, state, frame, unmount };
}
