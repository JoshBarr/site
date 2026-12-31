import { readFileSync } from "node:fs";
import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { board, from, type Look, PaneBuilder, type Station } from "./shapes";

// Real panes for the holes that public buildings' glass walls leave in the
// city's finest tiles (../../../buildings/fronts/draw.mjs), and a room behind
// each. The panes are where they were read off photos. The rooms are made up:
// a floor, a ceiling with lamps, and what a hall or a foyer has in it, no
// further back than the building goes.

/** Some panes that touch, on one wall: metres along it, and heights drawn. */
export interface Opening {
  /** The wall's left end as it's seen from outside, x and z, and its way on. */
  at: [number, number];
  right: [number, number];
  width: number;
  /** Its foot, or the ground's, and the roof over each end of the glass. */
  foot: number;
  roof: [number, number];
  /** How far back its room can go. */
  deep: number;
  /** And at its left and right ends, where one can go further. */
  ends?: readonly [number, number];
  /** Each pane's left, right, sill and head. */
  panes: [number, number, number, number][];
  doors: [number, number, number, number][];
}

const FRONTS = "scripts/buildings/fronts/";

const read = (file: string) => JSON.parse(readFileSync(FRONTS + file, "utf8"));

/** Lit till late, as a library, a pool, a theatre or a pub is. */
const LATE =
  /library|pool|aquatic|museum|theatre|cinema|opera|events? centre|te papa|city gallery|arena|recreation|ākau|circa|hannah|embassy|fowler|town hall|marae|archives|whaea|auaha|shed 6|shed 22|zealandia|railway station|terminal|backbencher|fire station/i;

/** Homes, and the like: some are in, some are out and some are asleep. */
const HOMES =
  /quay wharf|flats|apartments|hotel|hannah’s factory|weir house|hospital/i;

/** Halls, however tall: all one room. */
const HALLS =
  /church|chapel|cathedral|temple|memorial|monastery|islamic|stadium|stand|pavilion|conference/i;

/** With a roof this far over its foot, a building has floors of offices, m. */
const STOREYS = 11;

const GLASS: Look = { tone: 0.04, day: 0.55, night: 0.12, mesh: 0 };

const LAMP_OFF = 0x808080;
const DARK = 0x2e2e2e;

/** The same each time, and different for each: 0 to 1. */
const roll = (seed: number) => {
  // Whole numbers only, which every machine agrees on.
  let n = Math.round(seed) >>> 0;
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d) >>> 0;
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39) >>> 0;

  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
};

const grey = (k: number) =>
  Math.round(255 * Math.min(Math.max(k, 0), 1)) * 0x010101;

/** A flat strip in from a wall's stations, `far` at each of them. */
function level(
  b: ModelBuilder,
  p: Station,
  q: Station,
  far: readonly [number, number],
  y: number,
  up: boolean,
  /** The height at `q`, where it slopes. */
  end = y
) {
  b.quad(
    from(p, 0, y + (up ? -20 : 20)),
    from(p, 0, y),
    from(q, 0, end),
    from(q, -far[1], end),
    from(p, -far[0], y)
  );
}

function room(
  b: ModelBuilder,
  opening: Opening,
  station: (u: number) => Station,
  open: [boolean, boolean],
  /** How bright it is at night, of 1. */
  lit: number,
  seed: number
) {
  const { panes, foot, roof, deep, width, ends: back = [deep, deep] } = opening;
  const l = Math.min(...panes.map((p) => p[0]));
  const r = Math.max(...panes.map((p) => p[1]));
  const low = Math.min(...panes.map((p) => p[2]));
  const high = Math.max(...panes.map((p) => p[3]));

  const from0 = Math.max(l - 0.12, 0.02);
  const to = Math.min(r + 0.12, width - 0.02);
  // Sills are at the floor, or a seat's or a bench's height over it.
  const floor = low - foot < 1.4 ? Math.min(foot + 0.02, low) : low - 0.5;
  // The ceiling goes up with the roof.
  const under = roof.map((y) => Math.min(high + 0.3, y - 0.12));
  const ceiling = Math.min(...under);

  const over = (u: number) =>
    under[0] +
    ((under[1] - under[0]) * Math.min(Math.max(u - l, 0), r - l)) / (r - l);

  const deepAt = (u: number) =>
    back[0] + ((back[1] - back[0]) * (u - from0)) / (to - from0);

  const [p, q] = [station(from0), station(to)];
  const glow = (k: number) => grey(k * Math.sqrt(lit));

  b.use(0x5a5a5a, glow(0.22));
  level(b, p, q, back, floor, true);
  b.use(0xb4b4b4, glow(0.5));
  level(b, p, q, back, under[0], false, under[1]);

  // The back, in panels never quite the same twice.
  const bays = Math.max(1, Math.round((to - from0) / 2.4));
  const at = (k: number) => station(from0 + ((to - from0) * k) / bays);
  const rail = Math.min(floor + 2.2, ceiling);

  for (let i = 0; i < bays; i++) {
    const [s, e] = [at(i), at(i + 1)];
    const chance = roll(seed + i * 131);
    const front = from(s, 5, (floor + ceiling) / 2);

    const [us, ue] = [i, i + 1].map((k) => from0 + ((to - from0) * k) / bays);
    const [ls, le] = [over(us), over(ue)];
    const [ds, de] = [-deepAt(us), -deepAt(ue)];

    for (const [y, top, last, tone, bright] of [
      [floor, rail, rail, 0.3 + 0.35 * chance, 0.42 + 0.3 * chance],
      [rail, ls, le, 0.62, 0.42 + 0.12 * chance],
    ]) {
      if (Math.max(top, last) - y < 0.05) continue;
      b.use(grey(tone), glow(bright));
      b.quad(
        [2 * s.at[0] - front[0], front[1], 2 * s.at[1] - front[2]],
        from(s, ds, y),
        from(e, de, y),
        from(e, de, last),
        from(s, ds, top)
      );
    }
  }

  // Its ends, but for a corner that's glass both ways.
  b.use(0x9a9a9a, glow(0.45));

  for (const [end, other, top, far, isOpen] of [
    [p, q, under[0], back[0], open[0]],
    [q, p, under[1], back[1], open[1]],
  ] as const) {
    if (isOpen) continue;

    const beyond: Vec = [
      2 * end.at[0] - other.at[0],
      (floor + ceiling) / 2,
      2 * end.at[1] - other.at[1],
    ];

    b.quad(
      beyond,
      from(end, 0, floor),
      from(end, -far, floor),
      from(end, -far, top),
      from(end, 0, top)
    );
  }

  const tall = ceiling - floor;
  const long = to - from0;

  // A mezzanine at the back of a tall one.
  if (tall > 6 && deep > 4) {
    const y = floor + 3.3;
    b.use(0x3a3a3a, glow(0.12));
    b.loft(
      [p, q].map((s, i): Vec[] => [
        from(s, -deep * 0.5, y),
        from(s, -deep * 0.5, y - 0.4),
        from(s, -back[i], y - 0.4),
        from(s, -back[i], y),
      ])
    );
    b.use(0x8a8a8a, glow(0.3));
    board(
      b,
      plan(p, -deep * 0.5),
      plan(q, -deep * 0.5),
      [y + 0.9, y + 1],
      0.05
    );
  }

  // Posts, in a long one.
  if (long > 9 && deep > 2.5) {
    b.use(0x6a6a6a, glow(0.2));
    const posts = Math.round(long / 6);

    for (let i = 1; i < posts; i++) {
      const s = station(from0 + (long * i) / posts);
      b.cylinder(
        from(s, -1.1, floor),
        from(s, -1.1, over(from0 + (long * i) / posts)),
        0.15
      );
    }
  }

  // Lamps along the ceiling, and under a mezzanine none.
  b.use(LAMP_OFF, glow(1));

  for (const share of deep > 4 ? [0.3, 0.68] : [0.5])
    for (let u = from0 + 0.9; u < to - 0.6; u += 2.6) {
      const y = Math.min(over(u), over(u + 1.25)) - 0.1;
      board(
        b,
        plan(station(u), -deepAt(u) * share),
        plan(
          station(Math.min(u + 1.25, to - 0.2)),
          -deepAt(Math.min(u + 1.25, to - 0.2)) * share
        ),
        [y - 0.05, y],
        0.12
      );
    }

  // Whatever's standing on the floor.
  if (low - floor < 1.4)
    for (let i = 0; i < long / 2.2; i++) {
      const chance = (k: number) => roll(seed + 7919 * k + i * 37);

      if (chance(1) > 0.7) continue;
      const u = from0 + 0.5 + chance(2) * Math.max(long - 2.4, 0);
      const room = Math.min(deepAt(u), deepAt(u + 1.7));

      if (room <= 2.4) continue;
      const d = -1 - chance(3) * (room - 1.8);
      b.use(grey(0.18 + 0.4 * chance(4)), glow(0.16));
      board(
        b,
        plan(station(u), d),
        plan(station(u + 0.7 + chance(5)), d),
        [floor, floor + 0.72 + 0.7 * chance(6) ** 2],
        0.6
      );
    }

  // The rail and stiles of any doors.
  b.use(DARK);

  for (const [left, right, sill, head] of opening.doors)
    for (const [u, v, y, h] of [
      [left, right, head - 0.08, head],
      [left, left + 0.07, sill, head],
      [right - 0.07, right, sill, head],
      [left, right, sill + 0.95, sill + 1.03],
    ])
      board(b, plan(station(u), 0.01), plan(station(v), 0.01), [y, h], 0.07);
}

/** An opening's panes, and the room behind them. */
export function fill(
  solid: ModelBuilder,
  glass: PaneBuilder,
  opening: Opening,
  {
    open = [false, false],
    lit = 1,
    seed = 1,
    look = GLASS,
  }: {
    /** Whether more glass goes on round the corner at each end. */
    open?: [boolean, boolean];
    /** How bright it is at night, of 1. */
    lit?: number;
    seed?: number;
    look?: Look;
  }
) {
  const { at, right } = opening;

  const station = (u: number): Station => ({
    at: [at[0] + right[0] * u, at[1] + right[1] * u],
    out: [-right[1], right[0]],
  });

  opening.panes.forEach(([l, r, s, h], i) =>
    glass.bay(station(l), station(r), {
      bay: i,
      off: -0.03,
      foot: [s, s],
      head: [h, h],
      sill: s,
      rise: h - s,
      lookAt: look,
    })
  );
  room(solid, opening, station, open, lit, seed);
}

const plan = (s: Station, off: number): [number, number] => {
  const [x, , z] = from(s, off, 0);

  return [x, z];
};

/** Whether two walls' glass meets at a corner there. */
const meets = (corner: [number, number], openings: Opening[], not: Opening) =>
  openings.some(
    (other) =>
      other !== not &&
      Math.abs(other.right[0] * not.right[0] + other.right[1] * not.right[1]) <
        0.9 &&
      [0, 1].some((end) => {
        const u = end
          ? Math.max(...other.panes.map((p) => p[1]))
          : Math.min(...other.panes.map((p) => p[0]));

        return (
          Math.hypot(
            other.at[0] + other.right[0] * u - corner[0],
            other.at[1] + other.right[1] * u - corner[1]
          ) < 1.1
        );
      })
  );

/** How bright one room of a building is at night, of 1. */
function brightness(
  name: string,
  { foot, roof, panes }: Opening,
  /** The same for all its rooms, and the room's own. */
  [own, seed]: [number, number]
) {
  const homes = HOMES.test(name);

  if (!homes && LATE.test(name)) return 1;
  const offices = Math.max(...roof) - foot > STOREYS && !HALLS.test(name);

  // Some clubs and halls have nobody in tonight.
  if (!homes && !offices) return [0.03, 0.12, 0.5, 0.9][own % 4];

  // Shops and foyers, at the street.
  if (Math.min(...panes.map((p) => p[2])) - foot < 1.2) return 0.8;

  return roll(seed) < (homes ? 0.55 : 0.25)
    ? 0.35 + 0.6 * roll(seed + 1)
    : 0.03;
}

interface Building {
  name: string;
  osm: number;
  ring: [number, number][];
}

/** The public building nearest a place, by its outline's middle. */
function nearest(sites: Building[], [east, north]: [number, number]) {
  let best: Building | undefined;
  let least = Infinity;

  for (const site of sites)
    for (const [i, a] of site.ring.entries()) {
      const b = site.ring[(i + 1) % site.ring.length];
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]];

      const t = Math.min(
        Math.max(
          ((east - a[0]) * dx + (north - a[1]) * dz) / (dx * dx + dz * dz || 1),
          0
        ),
        1
      );

      const far = Math.hypot(east - a[0] - t * dx, north - a[1] - t * dz);

      if (far < least) [least, best] = [far, site];
    }

  return best!;
}

/** Each building's glass in each tile, about a place on it, in the scene's metres. */
export function publicGlass(
  [originEast, originNorth]: readonly number[],
  /** Buildings with panes and rooms of their own, by OpenStreetMap way. */
  without: ReadonlySet<number>
) {
  const tiles: Record<string, Opening[]> = read("glass.json");
  const sites: Building[] = read("public.json");

  return Object.entries(tiles).flatMap(([key, all]) => {
    const placed = all.flatMap((found, k) => {
      const site = nearest(sites, [
        originEast + found.at[0],
        originNorth - found.at[1],
      ]);

      return without.has(site.osm) ? [] : [{ found, k, site }];
    });

    return [...Map.groupBy(placed, ({ site }) => site.osm)].map(
      ([osm, own]) => {
        const [{ found: first, site }] = own;
        const solid = new ModelBuilder();
        const glass = new PaneBuilder();
        const [x, z] = first.at.map(Math.round);
        const ground = Math.round(first.foot);
        const down = (y: number) => y - ground;

        for (const { found, k } of own) {
          const opening: Opening = {
            ...found,
            at: [found.at[0] - x, found.at[1] - z],
            foot: down(found.foot),
            roof: [down(found.roof[0]), down(found.roof[1])],
            panes: found.panes.map(([l, r, s, h]) => [l, r, down(s), down(h)]),
            doors: found.doors.map(([l, r, s, h]) => [l, r, down(s), down(h)]),
          };

          const seed = Math.round(site.ring[0][0] * 10);

          const corner = (u: number): [number, number] => [
            found.at[0] + found.right[0] * u,
            found.at[1] + found.right[1] * u,
          ];

          fill(solid, glass, opening, {
            open: [
              meets(
                corner(Math.min(...found.panes.map((p) => p[0]))),
                all,
                found
              ),
              meets(
                corner(Math.max(...found.panes.map((p) => p[1]))),
                all,
                found
              ),
            ],
            lit: brightness(site.name, opening, [seed, seed + k * 6007]),
            seed: seed + k * 6007,
          });
        }

        const at: Vec = [x, ground, z];

        return {
          id: "glass-" + key.replaceAll("/", "-") + "-" + osm,
          at,
          solid: solid.build(),
          glass: glass.build(),
        };
      }
    );
  });
}
