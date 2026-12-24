import type { GridFlow, SiteCode } from "../../lib/gridFlow";

/**
 * A grid exit point on the map, or a wind farm's: the megawatts it's taken to be working flat
 * out at. For a wind farm that's what it can send out. For the rest it's
 * about the winter peak its load reaches, and those are from memory of
 * Transpower's planning reports, not looked up: near enough for how bright
 * a line is, and worth checking against a winter of readings.
 */
interface Substation {
  code: SiteCode;
  most: number;
  /** A wind farm: it's the megawatts sent out that count. */
  sends?: boolean;
}

export const SUBSTATIONS: Substation[] = [
  { code: "CPK", most: 190 },
  { code: "GFD", most: 60 },
  { code: "HAY", most: 40 },
  // Its 110 kV comes in under the ground from a gantry up the gorge.
  { code: "KWA", most: 45 },
  { code: "MLG", most: 75 },
  { code: "PNI", most: 22 },
  { code: "TKR", most: 97 },
  { code: "UHT", most: 33 },
  { code: "WIL", most: 55 },
  // West Wind: 62 turbines of 2.3 MW.
  {
    code: "WWD",
    most: 142.6,
    sends: true,
  },
];

/**
 * The link's transfer's posted for each half hour, half an hour or more
 * after: older than this, ms, and it's not known.
 */
const LINK_STALE = 2 * 3600_000;

/** Loads and the farms' output are five-minutely: this old, they're not known. */
const LOAD_STALE = 45 * 60_000;

/** The most the link sends north, MW (it's 850 south): pole 2 and pole 3. */
const LINK_MOST = 1200;

/**
 * The North Island's load on a summer's night and at a winter evening's
 * peak, MW, about: where between says how hard every substation's working
 * when theirs aren't known. From memory of Transpower's load charts, not
 * measured.
 */
const ISLAND_LEAST = 1800;
const ISLAND_MOST = 4600;

/** A substation over what it's taken to peak at is no brighter than this. */
const OVER = 1.2;

/** Meridian's farms, MW: 62 and 26 turbines of 2.3. */
const WEST_WIND = 142.6;
const MILL_CREEK = 59.8;

export interface Carried {
  /**
   * The HVDC link: `heading` 1 sending north to Haywards, -1 south, and
   * `transfer` how much of what it can, 0..1. Null when it's not known.
   */
  link: { heading: 1 | -1; transfer: number } | null;
  /**
   * How hard each of SUBSTATIONS is working, in their order: 0 idle, 1 its
   * most. All 1 when nothing's known.
   */
  levels: number[];
  /** How much of what each wind farm can send it's sending, 0..1; null unknown. */
  farms: { westWind: number | null; millCreek: number | null };
}

/**
 * URL overrides, for trying it out:
 *   ?hvdc=-600    the link's transfer, MW: northward positive
 *   ?load=40      every substation's load, percent of its most
 *   ?farms=75     the wind farms' output, percent of what they can
 */
export interface Tried {
  hvdc?: number;
  load?: number;
  farms?: number;
}

export function tried(search: string): Tried {
  const params = new URLSearchParams(search);

  const number = (name: string) => {
    const value = Number(params.get(name));

    return params.get(name) && Number.isFinite(value) ? value : undefined;
  };

  return { hvdc: number("hvdc"), load: number("load"), farms: number("farms") };
}

const within = (value: number, most = 1) => Math.min(Math.max(value, 0), most);

/** What `flow` (as /api/grid has it) comes to at `now`, with what's `tried`. */
export function carried(
  flow: GridFlow | null,
  now: number,
  { hvdc, load, farms }: Tried = {}
): Carried {
  const fresh = <T extends { time: number }>(
    reading: T | null,
    stale: number
  ) => (reading && now - reading.time < stale ? reading : null);

  const transfer = hvdc ?? fresh(flow?.hvdc ?? null, LINK_STALE)?.mw;
  const sites = fresh(flow?.sites ?? null, LOAD_STALE);
  const island = fresh(flow?.northIsland ?? null, LOAD_STALE);

  // With no substation's known, the island's load stands for them all.
  const everywhere =
    load !== undefined
      ? within(load / 100, OVER)
      : island
        ? within(
            (island.mw - ISLAND_LEAST) / (ISLAND_MOST - ISLAND_LEAST),
            OVER
          )
        : 1;

  const output = (mw: number | undefined, most: number) =>
    farms !== undefined
      ? within(farms / 100)
      : mw === undefined
        ? null
        : within(mw / most);

  const westWind = output(sites?.generation.WWD, WEST_WIND);

  return {
    link:
      transfer === undefined
        ? null
        : {
            heading: transfer < 0 ? -1 : 1,
            transfer: within(Math.abs(transfer) / LINK_MOST),
          },
    levels: SUBSTATIONS.map(({ code, most, sends }) => {
      if (sends) return westWind ?? everywhere;

      const taken = load === undefined ? sites?.load[code] : undefined;

      return taken === undefined ? everywhere : within(taken / most, OVER);
    }),
    farms: { westWind, millCreek: output(sites?.generation.WIL, MILL_CREEK) },
  };
}
