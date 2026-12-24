import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { addFocusSubjects, type FocusSubject } from "../lens";
import { switchedOff } from "../stats";
import {
  gridLit,
  link,
  placeLink,
  setLink,
  standTowers,
  stepGrid,
  toggleGrid,
} from "./energise";
import { levelsOf } from "./feed";
import { useGridFlow } from "./flow";
import { stationCodes } from "../../../city/power";
import { culling, lookFrom } from "./cells";
import { exposeForCost } from "../cost";
import { VISIBILITY_PRIORITY } from "../frameOrder";
import { devicePixelAngle, focalPixels } from "../landmarks/common";
import { bindingsFor } from "../lighting/bindings";
import { useRenderer } from "../renderer";
import { track } from "../loading";
import { fetchPack, type Models } from "../assets/modelPack";
import { PreparedModels } from "../assets/PreparedModels";
import { bound, createPowerPool, readPage, visible } from "./pool";
import type { PowerIndex, PowerRun } from "./tiles";

/** Retain pages behind the camera during quick pans and orbit reversals. */
const KEEP_MS = 8000;
const PREFETCH = 600;

export function Power({ root }: { root: string }) {
  return (
    <PreparedModels<PowerIndex> url={root + "/index.bin"}>
      {(models) => <Grid models={models} root={root} />}
    </PreparedModels>
  );
}

function Grid({ models, root }: { models: Models<PowerIndex>; root: string }) {
  const renderer = useRenderer();
  const camera = useThree((state) => state.camera);
  const { sunIntensity } = bindingsFor(renderer);
  const carried = useGridFlow();
  const catalog = models.metadata;

  const pool = useMemo(
    () => createPowerPool(models, renderer),
    [models, renderer]
  );

  const weights = useMemo(() => {
    const slots = catalog.stations.map((code) => stationCodes.indexOf(code));

    if (slots.some((i) => i < 0))
      throw Error("Unknown power station in tile index");
    const shares = models.geometry("weights").getAttribute("shares").array;

    if (!(shares instanceof Float32Array))
      throw Error("Invalid power station weights");

    return { sites: slots.length, slots, shares };
  }, [catalog, models]);

  const levels = useMemo(
    () =>
      levelsOf(
        weights,
        weights.slots.map((i) => carried.levels[i])
      ),
    [weights, carried]
  );

  const stream = useMemo(() => powerStream(catalog, root), [catalog, root]);
  useEffect(() => () => stream.dispose(), [stream]);
  useEffect(() => () => pool.dispose(), [pool]);
  useEffect(() => exposeForCost({ power: culling }), []);
  useEffect(() => setLink(carried.link), [carried]);

  useEffect(() => {
    const night = link.night.value;

    if (switchedOff("gridnight")) link.night.value = 0;
    const [x, z] = catalog.terminal;
    placeLink(x, 0, z);

    if (
      new URLSearchParams(location.search).get("grid") === "lit" &&
      !gridLit()
    )
      toggleGrid(catalog.start);

    return () => {
      link.night.value = night;
    };
  }, [catalog]);

  useFrame((state, delta) => {
    stepGrid(delta);
    const eye = lookFrom(camera);
    const focal = focalPixels(state);
    const wireFocal = 1.25 * Math.max(focal, 1 / devicePixelAngle.value);
    const sun = sunIntensity.value;
    stream.update(
      performance.now(),
      (page) => visible(page, eye, focal, wireFocal, sun, PREFETCH),
      pool,
      levels
    );

    for (const batch of pool.batches) batch.draw(eye, focal, wireFocal, sun);
  }, VISIBILITY_PRIORITY);

  return (
    <>
      {pool.batches.map(({ mesh }) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </>
  );
}

interface Slot {
  page: PowerIndex["pages"][number];
  bounds: ReturnType<typeof bound>;
  expires: number;
  retry: number;
  pending?: AbortController;
  data?: ReturnType<typeof readPage>;
}

export function powerStream(catalog: PowerIndex, root: string) {
  const slots: Slot[] = catalog.pages.map((page) => ({
    page,
    bounds: bound(page),
    expires: 0,
    retry: 0,
  }));

  let dirty = false;
  let previous: Float32Array | undefined;
  let release: (() => void) | undefined;

  async function load(slot: Slot) {
    const controller = new AbortController();
    slot.pending = controller;
    const { key, revision } = slot.page;

    try {
      const models = await fetchPack<PowerRun[]>(
        root + "/" + key + ".bin?v=" + revision,
        controller.signal
      );

      if (controller.signal.aborted) return;
      slot.data = readPage(models);
      dirty = true;
    } catch (error) {
      if (!controller.signal.aborted) {
        slot.retry = performance.now() + 10000;
        console.error("[power]", key, error);
      }
    } finally {
      if (slot.pending === controller) slot.pending = undefined;
    }
  }

  function drop(slot: Slot) {
    slot.pending?.abort();
    slot.pending = undefined;

    if (!slot.data) return;

    for (const { shape } of slot.data.runs) shape.dispose();
    slot.data = undefined;
    dirty = true;
  }

  function update(
    now: number,
    wanted: (page: Slot["bounds"]) => boolean,
    pool: {
      batches: Pick<
        ReturnType<typeof createPowerPool>["batches"][number],
        "load" | "update"
      >[];
    },
    levels: Float32Array
  ) {
    for (const slot of slots) {
      if (wanted(slot.bounds)) {
        slot.expires = now + KEEP_MS;

        if (!slot.data && !slot.pending && now >= slot.retry) track(load(slot));
      } else if (now >= slot.expires && (slot.data || slot.pending)) drop(slot);
    }

    if (dirty) {
      const loaded = slots.flatMap((s) => (s.data ? [s.data] : []));
      const runs = loaded.flatMap((data) => data.runs);

      for (const batch of pool.batches) batch.load(runs);
      release?.();
      const towers = loaded.flatMap((data) => data.towers);
      const unstand = standTowers(towers);

      const unfocus = addFocusSubjects(
        towers.map(({ position, height }): FocusSubject => ({
          kind: "post",
          base: position,
          height,
          radius: () => 3,
        }))
      );

      release = () => {
        unstand();
        unfocus();
      };
    }

    if (dirty || previous !== levels) {
      for (const batch of pool.batches) batch.update(levels);
      previous = levels;
    }

    dirty = false;
  }

  return {
    update,
    dispose() {
      for (const slot of slots) drop(slot);
      release?.();
      release = undefined;
    },
  };
}
