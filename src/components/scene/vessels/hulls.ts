import type { Vessel } from "./useVessels";
import type { Kind, Lights, Point } from "./models";
import { CHARCOAL } from "./shipyard";
import { harbourShip } from "./harbourShips";
import { random } from "../landmarks/common";

function kindOf(type: number): Kind {
  if (type >= 60 && type < 70) return "passenger";

  if (type >= 70 && type < 80) return "cargo";

  if (type >= 80 && type < 90) return "tanker";

  if (type === 31 || type === 32 || type === 52) return "tug";

  if (type === 50) return "pilot";

  if (type === 36) return "sailing";

  if (type === 37) return "pleasure";

  if (type === 30) return "fishing";

  return "other";
}

/** Typical size when a ship hasn't reported its own, and its greys. */
const KINDS: Record<
  Kind,
  { length: number; beam: number; hull: number; deck: number }
> = {
  passenger: { length: 30, beam: 9, hull: 0xe9e9e9, deck: 0xd8d8d8 },
  cargo: { length: 160, beam: 27, hull: 0x383838, deck: 0x5e5e5e },
  tanker: { length: 140, beam: 22, hull: 0x2a2a2a, deck: 0x6a6a6a },
  tug: { length: 28, beam: 11, hull: 0x1f1f1f, deck: 0x8a8a8a },
  pilot: { length: 16, beam: 5, hull: 0x2b2b2b, deck: 0x8a8a8a },
  sailing: { length: 11, beam: 3.6, hull: 0xf0f0f0, deck: 0xcacaca },
  pleasure: { length: 10, beam: 3.4, hull: 0xf0f0f0, deck: 0xe6e6e6 },
  fishing: { length: 20, beam: 6, hull: 0x4a4a4a, deck: 0x7e7e7e },
  other: { length: 15, beam: 5, hull: 0x3f3f3f, deck: 0x8a8a8a },
};

const WHITE = 0xf2f2f2;

/** Container stacks, light to dark, so cargo ships still vary. */
const CONTAINERS = [0x9a9a9a, 0x7a7a7a, 0x5c5c5c, 0x8a8a8a];

/** A block on deck, from `from` to `to` of the length, bow (0) to stern (1). */
interface Part {
  from: number;
  to: number;
  /** Fraction of the beam. */
  width: number;
  height: number;
  color: number;
}

export interface Hull {
  kind: Kind;
  length: number;
  beam: number;
  /** Deck height above the water. */
  freeboard: number;
  /** Hull centre from the AIS antenna: metres forward, metres to starboard. */
  offset: [number, number];
  /** The antenna, 0 at the bow to 1 at the stern, if the ship says. */
  antenna: number | null;
  hull: number;
  deck: number;
  parts: Part[];
  lights: Lights;
  /** Radians, so a harbour of boats doesn't bob in step. */
  phase: number;
  /** How far through lighting-up its crew switch the lights on, 0..1. */
  switchOn: number;
}

function lightsFor(
  parts: Part[],
  length: number,
  beam: number,
  freeboard: number
): Lights {
  const bridge = parts[0];
  const tallest = parts.reduce((a, b) => (b.height > a.height ? b : a));
  const top = freeboard + tallest.height + 0.3;

  const side = (sign: number): Point => [
    (sign * bridge.width * beam) / 2,
    freeboard + bridge.height * 0.7,
    (bridge.from - 0.5) * length,
  ];

  return {
    masthead: [0, top, (tallest.from - 0.5) * length],
    port: side(-1),
    starboard: side(1),
    stern: [0, freeboard + 0.3, length * 0.49],
    anchor: [0, top, ((tallest.from + tallest.to) / 2 - 0.5) * length],
  };
}

function partsFor(kind: Kind, length: number, mmsi: number): Part[] {
  const block = (
    from: number,
    to: number,
    width: number,
    height: number,
    color = WHITE
  ) => ({ from, to, width, height, color });

  switch (kind) {
    case "passenger":
      // Cook Strait ferries are mostly superstructure; harbour ferries less so.
      return length >= 80
        ? [block(0.1, 0.8, 0.92, length * 0.11)]
        : [block(0.25, 0.8, 0.85, Math.max(2.5, length * 0.1))];
    case "cargo":
      return [
        block(0.8, 0.93, 0.95, length * 0.13),
        block(
          0.12,
          0.78,
          0.9,
          length * 0.04,
          CONTAINERS[Math.floor(random(mmsi) * CONTAINERS.length)]
        ),
      ];
    case "tanker":
      return [block(0.82, 0.94, 0.95, length * 0.12)];
    case "tug":
      return [block(0.2, 0.5, 0.75, Math.max(3, length * 0.18))];
    case "pilot":
      return [block(0.25, 0.55, 0.75, Math.max(2, length * 0.16))];
    case "sailing":
      return [
        block(0.35, 0.6, 0.5, Math.max(0.6, length * 0.05)),
        // The mast.
        block(0.3, 0.32, 0.04, length * 1.4, 0xdddddd),
      ];
    case "pleasure":
      return [block(0.3, 0.65, 0.7, Math.max(1.2, length * 0.12))];
    case "fishing":
      return [block(0.2, 0.45, 0.8, Math.max(2.5, length * 0.15))];
    default:
      return [block(0.3, 0.6, 0.75, Math.max(2, length * 0.14))];
  }
}

export function hullFor({
  mmsi,
  type,
  dimension,
  name,
}: Pick<Vessel, "name" | "mmsi" | "type" | "dimension">): Hull {
  const named = harbourShip(name);
  const kind = named?.kind ?? kindOf(type);
  const typical = KINDS[kind];
  let length = named?.length ?? typical.length;
  let beam = named?.beam ?? typical.beam;
  let offset: [number, number] = [0, 0];
  let antenna: number | null = null;

  if (dimension) {
    const [bow, stern, port, starboard] = dimension;

    // Some transponders are set up with nonsense; keep to plausible ships.
    if (
      bow + stern <= 400 &&
      port + starboard <= 70 &&
      (!named ||
        (Math.abs(bow + stern - named.length) < named.length * 0.2 &&
          Math.abs(port + starboard - named.beam) < named.beam * 0.3))
    ) {
      length = Math.max(bow + stern, 3);
      beam = Math.max(port + starboard, 1);
      offset = [(bow - stern) / 2, (starboard - port) / 2];
      antenna = bow + stern > 0 ? bow / (bow + stern) : null;
    }
  }

  const freeboard =
    named?.freeboard ??
    (length >= 80
      ? Math.min(14, length * 0.065)
      : Math.max(0.8, length * 0.09));

  const parts = partsFor(kind, length, mmsi);

  let paint = typical.hull;

  if (named?.kind === "passenger" && length > 80) {
    const blue = named.name === "Livia" || named.name === "Connemara";
    const kaitaki = named.name === "Kaitaki";

    if (blue) paint = CHARCOAL;
    parts[0] = {
      from: 0.12,
      to: kaitaki ? 0.49 : 0.4,
      width: 0.96,
      height: kaitaki ? 19 : 16,
      color: WHITE,
    };
    parts.push({
      from: blue ? 0.4 : 0.65,
      to: blue ? 0.96 : 0.74,
      width: blue ? 0.96 : 0.46,
      height: blue ? 5 : 16,
      color: blue ? WHITE : CHARCOAL,
    });
  }

  if (named?.name === "Hikitia") {
    parts.push({
      from: 0.47,
      to: 0.54,
      width: 0.26,
      height: 19,
      color: 0x343434,
    });
  }

  return {
    kind,
    length,
    beam,
    freeboard,
    offset,
    antenna,
    hull: paint,
    deck: typical.deck,
    parts,
    lights: lightsFor(parts, length, beam, freeboard),
    phase: random(mmsi + 1) * 2 * Math.PI,
    switchOn: random(mmsi + 2),
  };
}
