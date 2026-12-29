import { ShapeUtils, Vector2 } from "three/webgpu";
import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  between,
  board,
  curve,
  from,
  type Look,
  PaneBuilder,
  type Station,
  straight,
} from "./shapes";
import { sign, widthOf } from "./letters";
import type { Civic } from "./types";
import type { Place } from "./plan";

// Tākina, the convention centre across Cable Street from Te Papa: a skin of
// bronze mesh glass over a black hull, with a terrace cut in it like an eye.
//
// The outline's OpenStreetMap's (way 1028184544) and the council's model's,
// which agree. The Cable Street side is off the architects' drawing of it
// (Studio Pacific's, in Architecture NZ, 5 July 2023), whose curves are in the
// tables below in its own pixels. Wakefield Street's are off a photo square on
// to it, by counting panes. What's behind the glass is a likeness, from photos
// at night. The lane's side, and how far in things go, are guesses.
//
// Everything's in metres from the site's middle and the council's ground, on
// axes turned to face Cable Street: u runs west to east along it, less
// 24 degrees, and v away from it, toward Wakefield Street.

/** Where that is, NZTM and above the sea, and how far it's turned. */
const TAKINA = {
  site: [1749139.486, 5427353.362, 3],
  turn: 24,
} as const;

const TURN = (TAKINA.turn * Math.PI) / 180;

/** The skin's corners, from Wakefield Street's west end round to Cable Street's. */
const CORNERS: Place[] = [
  [-36.8, 25.2],
  [-26.4, 28],
  [-21, 29.1],
  [-17.5, 29.8],
  [34.5, 30],
  [34.4, -35],
  [-9.4, -35],
  [-14.3, -35.4],
  [-19, -36.2],
  [-26, -37.6],
  [-40.6, -41],
];

/** The two that are rounded, and how much, m. */
const ROUNDED = new Map([
  [4, 4],
  [5, 4],
]);

/** Behind, against the neighbours, from Cable Street to Wakefield Street. */
const PARTY: Place[] = [
  [-40.6, -41],
  [-48.3, -9.9],
  [-32.5, -5.9],
  [-32.6, 1.1],
  [-30.9, 1.1],
  [-36.8, 25.2],
];

/** A pane's width, m, as the drawing has them, and a floor of them's height. */
const PANE = 1.2;
const RISE = 3.68;

/** The lowest of the lines across the skin. */
const SILL = 3.41;

/** Under the ground all round, which falls toward the streets. */
const DOWN = -3;

/** The ground floor, and how high the terrace is. */
const FLOOR = -0.35;
const TERRACE = 14.54;

/** The flat of the roof, and how far in it starts. */
const ROOF = 24.9;
const EAVES = 4.2;

// Greys.
const HULL = 0x444444;
const LIP = 0x484848;
const EDGE = 0x262626;
const ROOFING = 0x5e5e5e;
const RIBS = 0x2e2e2e;
const PARTY_WALL = 0x343434;
const STONE = 0xb4b4b4;
const INSIDE = 0x3c3c3c;
const SLAB = 0x202020;
const LAMP = 0xffffff;
const LAMP_OFF = 0x808080;
const PLANT = 0xa8a8a8;

/** Mesh glass, plain and where it's stripped back to see out, and clear. */
const MESH: Look = { tone: 0.26, day: 0.95, night: 0.92, mesh: 1 };
const BARE: Look = { tone: 0.17, day: 0.85, night: 0.36, mesh: 0.8 };
const CLEAR: Look = { tone: 0.05, day: 0.6, night: 0.16, mesh: 0 };

// The drawing, in pixels of its enlargement: 28.75 to a metre, the skin's
// east edge at 267 and the street at 893, 1.15 m under the council's ground.
const PIXELS = 28.75;
const drawnAt = (u: number) => 267 + (34.4 - u) * PIXELS;
const height = (y: number) => (893 - y) / PIXELS - 1.15;

const drawn = (table: [number, number][]) => {
  const read = curve(table.map(([x, y]) => [x, height(y)]));

  return (u: number) => read(drawnAt(u));
};

/** The wave: the roof's edge from the east, then the terrace's sill. */
const wave = drawn([
  [267, 166],
  [350, 158],
  [430, 152],
  [590, 148],
  [700, 153],
  [800, 161],
  [900, 178],
  [1000, 200],
  [1100, 233],
  [1200, 272],
  [1300, 314],
  [1400, 355],
  [1500, 389],
  [1600, 416],
  [1686, 434],
  [1766, 442],
  [2066, 442],
  [2126, 436],
  [2166, 420],
  [2216, 383],
  [2251, 335],
  [2263, 300],
]);

/** Where the roof's edge leaves it, and what it does from there. */
const PARTS = 900;

const crest = drawn([
  [900, 178],
  [1000, 174],
  [1216, 173],
  [1400, 172],
  [1600, 170],
  [1716, 168],
  [1816, 163],
  [1916, 158],
  [2016, 153],
  [2116, 147],
  [2216, 136],
  [2316, 123],
  [2423, 104],
]);

/** The terrace's head, from where the wave meets it to its round end. */
const EYE = [1161, 2263] as const;

const lid = drawn([
  [1161, 256],
  [2200, 256],
  [2236, 260],
  [2256, 275],
  [2263, 300],
]);

/** The top of the canopy's lip along Cable Street, and the arch behind it. */
const cableLip = drawn([
  [267, 765],
  [500, 765],
  [600, 770],
  [750, 780],
  [900, 791],
  [1000, 797],
  [1130, 800],
  [1216, 799],
  [1316, 790],
  [1400, 777],
  [1516, 757],
  [1616, 738],
  [1716, 717],
  [1816, 702],
  [1916, 694],
  [2016, 691],
  [2116, 697],
  [2200, 712],
  [2270, 745],
  [2320, 790],
  [2355, 840],
  [2380, 893],
  [2400, 960],
]);

const cableArch = drawn([
  [267, 794],
  [600, 797],
  [720, 806],
  [860, 826],
  [940, 843],
  [1000, 868],
  [1050, 893],
  [1090, 950],
  [1360, 950],
  [1400, 893],
  [1440, 866],
  [1516, 826],
  [1616, 786],
  [1716, 758],
  [1816, 738],
  [1916, 724],
  [2016, 720],
  [2086, 728],
  [2146, 750],
  [2200, 793],
  [2236, 840],
  [2256, 893],
  [2275, 950],
]);

/** Between these the mesh is stripped back, on the floors people look out of. */
const cableOver = drawn([
  [267, 272],
  [600, 273],
  [700, 277],
  [800, 288],
  [900, 302],
  [1000, 324],
  [1100, 354],
  [1200, 400],
  [1290, 446],
  [1400, 485],
  [1500, 503],
  [1600, 508],
]);

const cableUnder = drawn([
  [860, 656],
  [950, 645],
  [1050, 618],
  [1130, 596],
  [1200, 589],
  [1290, 594],
  [1400, 622],
  [1500, 648],
  [1560, 656],
]);

/** As far as that goes. */
const CABLE_CLEAR = 2330;

// Wakefield Street, by how many panes from its west end.
const wakefieldTop = curve([
  [0, 19],
  [4, 20.9],
  [8.2, 22.5],
  [12.7, 23.8],
  [17, 24.55],
  [22, 24.55],
  [25, 24.26],
  [28.4, 23.26],
  [31.7, 21.97],
  [35, 20.5],
  [38.4, 19.3],
  [41.7, 18.65],
  [44.3, 18.83],
  [46.6, 19.94],
  [49.3, 21.4],
  [51.6, 22.9],
  [53.9, 23.93],
  [57, 24.26],
]);

/** The screen behind that, round the roof. */
const wakefieldScreen = curve([
  [0, 19.3],
  [2.3, 21.8],
  [9.7, 23.3],
  [13, 24.3],
  [17, 24.8],
  [26.8, 24.75],
  [30, 24.25],
  [33.4, 23.4],
  [36.7, 22.7],
  [39.4, 22.15],
  [41.7, 21.97],
  [44.3, 22.2],
  [47.6, 23.15],
  [51, 23.8],
  [54, 24.25],
  [57, 24.5],
]);

const wakefieldLip = curve([
  [5, -3],
  [5.5, -1.4],
  [6, 4.3],
  [6.65, 7.9],
  [7.25, 10],
  [8.25, 10.9],
  [9.05, 10.5],
  [9.8, 9],
  [10.8, 6.8],
  [12.1, 5],
  [13.5, 3.5],
  [14.9, 2.5],
  [16.8, 1.7],
  [18.2, 1.4],
  [21, 1.2],
  [27, 1.15],
  [33, 1.3],
  [40, 1.6],
  [48, 1.95],
  [57, 2.2],
]);

/** The way in under it, and the ground floor's glass past the hull. */
const wakefieldArch = curve([
  [6.6, -3.4],
  [6.95, -1.4],
  [7.25, 2.4],
  [7.85, 4.1],
  [8.65, 5],
  [9.45, 5.4],
  [10.4, 4.8],
  [11.3, 3.3],
  [12, 1.6],
  [12.6, -1.2],
  [13, -3.4],
  [20.3, -3.4],
  [21, -1.9],
  [21.7, -0.6],
  [22.7, 0.2],
  [24.3, 0.5],
  [27, 0.55],
  [40, 1],
  [57, 1.6],
]);

/** What the photo at dusk shows through the mesh, floor by floor. */
const dome = curve([
  [3, 14.5],
  [6, 15.2],
  [10, 16.1],
  [17, 16.65],
  [22, 16.6],
  [27, 15.6],
  [33.5, 14.5],
]);

const bowl = curve([
  [18, 9.6],
  [20, 9.1],
  [23.5, 7.5],
  [26.8, 7.2],
  [30, 7.5],
  [34, 8.7],
  [36.7, 9.6],
]);

const wakefieldClear = (pane: number, y: number) =>
  (y > 14.47 && y < dome(pane)) ||
  (pane > 8 && pane < 36 && y > 10.78 && y < 13) ||
  (y < 9.6 && y > bowl(pane)) ||
  (pane > 36 && pane < 49 && y > 10.78 && y < 12.7) ||
  (pane > 54 && pane < 56.4 && y > 10.9 && y < 12.6);

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);
const clamp = (t: number) => Math.min(Math.max(t, 0), 1);

type Side = "wakefield" | "lane" | "cable";

interface Column extends Station {
  side: Side;
  /** Panes from Wakefield Street's west end, and where on Cable Street. */
  pane: number;
  u: number;
}

/** Turned back to the scene's own axes. */
const turned = ([u, v]: Place): [number, number] => [
  u * Math.cos(TURN) - v * Math.sin(TURN),
  u * Math.sin(TURN) + v * Math.cos(TURN),
];

/** The skin's frames, all the way round. */
function columns() {
  const found: Column[] = [];

  const add = (stations: Station[], side: Side) => {
    for (const { at, out } of stations)
      found.push({
        at: turned(at),
        out: turned(out),
        side,
        pane: found.length,
        u: at[0],
      });
  };

  for (let i = 1; i < CORNERS.length; i++) {
    const [a, b] = [CORNERS[i - 1], CORNERS[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const unit = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const s = ROUNDED.get(i - 1) ?? 0;
    const e = ROUNDED.get(i) ?? 0;

    const p: Place = [a[0] + unit[0] * s, a[1] + unit[1] * s];
    const q: Place = [b[0] - unit[0] * e, b[1] - unit[1] * e];
    const side = i <= 4 ? "wakefield" : i === 5 ? "lane" : "cable";
    const run = straight(p, q, Math.round((length - s - e) / PANE));
    // Corners between straights are the next one's to start.
    add(e || i === CORNERS.length - 1 ? run : run.slice(0, -1), side);

    if (!e) continue;
    const next = CORNERS[i + 1];
    const after = Math.hypot(next[0] - b[0], next[1] - b[1]);
    const turn = [(next[0] - b[0]) / after, (next[1] - b[1]) / after];
    const middle: Place = [q[0] + turn[0] * e, q[1] + turn[1] * e];
    const steps = 8;

    add(
      Array.from({ length: steps - 1 }, (_, k) => {
        const angle = (((k + 1) / steps) * Math.PI) / 2;

        const out: [number, number] = [
          unit[0] * Math.sin(angle) - turn[0] * Math.cos(angle),
          unit[1] * Math.sin(angle) - turn[1] * Math.cos(angle),
        ];

        return {
          at: [middle[0] + out[0] * e, middle[1] + out[1] * e],
          out,
        };
      }),
      i === 4 ? "wakefield" : "cable"
    );
  }

  return found;
}

/** How far along the lane, 0 to 1. */
const alongLane = (c: Column, all: Column[]) => {
  const lane = all.filter(({ side }) => side === "lane");

  return (c.pane - lane[0].pane) / (lane.length - 1);
};

interface Section extends Column {
  /** The skin's head, its foot (the lip's top), and the roof's edge. */
  head: number;
  lip: number;
  screen: number;
  /** How far the lip stands out, and what's under it. */
  reach: number;
  arch: number;
  /** How far in the glass under it is. */
  deep: number;
}

/** As many again between them where the lip and arch turn too fast for panes. */
const finely = (all: Column[]) =>
  all.flatMap((a, i) => {
    const b = all[i + 1];

    const tight =
      a.side === "wakefield"
        ? a.pane > 4 && a.pane < 16
        : a.side === "cable" && drawnAt(a.u) > 2080;

    if (!b || !tight) return [a];
    const parts = 5;

    return Array.from({ length: parts }, (_, k) => ({
      ...a,
      ...between(a, b, k / parts),
      pane: mix(a.pane, b.pane, k / parts),
      u: mix(a.u, b.u, k / parts),
    }));
  });

function sections(all: Column[]) {
  return all.map((c): Section => {
    if (c.side === "wakefield") {
      const { pane } = c;
      const lip = wakefieldLip(pane);

      return {
        ...c,
        head: wakefieldTop(pane),
        screen: wakefieldScreen(pane),
        lip,
        reach: mix(
          0.5,
          mix(2.3, 1.7, clamp((pane - 9) / 12)),
          clamp((pane - 5) / 2)
        ),
        arch: wakefieldArch(pane),
        deep: 1.4,
      };
    }

    if (c.side === "lane") {
      const t = alongLane(c, all);

      return {
        ...c,
        head: mix(24.26, wave(34.4), t),
        screen: mix(24.5, 24.7, t),
        lip: mix(2.2, cableLip(34.4), ease(t)),
        // It widens over the dock, half way along.
        reach: 1.7 + 2.1 * Math.exp(-(((t - 0.45) / 0.16) ** 2)) + 0.9 * t ** 6,
        arch: mix(1.6, 2.2, t),
        deep: 1.4,
      };
    }

    const x = drawnAt(c.u);
    const foot = clamp((2400 - x) / 160);

    return {
      ...c,
      head: x > PARTS ? crest(c.u) : wave(c.u),
      screen: ROOF - 0.2,
      lip: cableLip(c.u),
      reach: mix(0.35, 2.6, ease(foot)),
      arch: cableArch(c.u),
      deep: 2.4,
    };
  });
}

/** How far a curve strays from the straight line between two sections, up or down. */
function strays(a: Section, b: Section, f: (s: Section) => number) {
  // The lane's is straight, and measured along the whole of it.
  if (a.side === "lane") return { up: 0, down: 0 };

  const middle = [0.2, 0.4, 0.6, 0.8].map((t) => {
    const [own] = sections([
      { ...a, pane: mix(a.pane, b.pane, t), u: mix(a.u, b.u, t) },
    ]);

    return f(own) - mix(f(a), f(b), t);
  });

  return { up: Math.max(...middle, 0), down: Math.min(...middle, 0) };
}

/** The skin: every pane from the lip to the roof but for the terrace's. */
function skin(glass: PaneBuilder, all: Section[]) {
  for (let i = 1; i < all.length; i++) {
    const [a, b] = [all[i - 1], all[i]];
    const cable = a.side === "cable" || b.side === "cable";
    const place = { bay: i, off: 0, sill: SILL, rise: RISE };

    const { down } = strays(a, b, ({ lip }) => lip);

    const foot: [number, number] = [
      Math.max(a.lip + down, DOWN),
      Math.max(b.lip + down, DOWN),
    ];

    const head: [number, number] = [a.head, b.head];

    if (!cable) {
      const middle = (a.pane + b.pane) / 2;

      const both = (f: (n: number) => number): [number, number] => [
        f(a.pane),
        f(b.pane),
      ];

      const clear = a.side === "wakefield" && b.side === "wakefield";

      glass.bay(a, b, {
        ...place,
        foot,
        head,
        cuts: clear
          ? [
              ...[9.6, 10.78, 12.7, 13, 14.47].map((y): [number, number] => [
                y,
                y,
              ]),
              both(dome),
              both(bowl),
            ]
          : [],
        lookAt: (_, y) => (clear && wakefieldClear(middle, y) ? BARE : MESH),
      });
      continue;
    }

    const both = (f: (u: number) => number): [number, number] => [
      f(a.u),
      f(b.u),
    ];

    const x = drawnAt((a.u + b.u) / 2);
    const [over, under] = [cableOver, cableUnder];

    const lookAt = (t: number, y: number) => {
      const u = mix(a.u, b.u, t);

      return x < CABLE_CLEAR && y < over(u) && y > under(u) ? BARE : MESH;
    };

    const cuts = [both(over), both(under)];

    if (x < EYE[0] || x > EYE[1]) {
      glass.bay(a, b, { ...place, foot, head, cuts, lookAt });
      continue;
    }

    glass.bay(a, b, { ...place, foot, head: both(wave), cuts, lookAt });
    glass.bay(a, b, { ...place, foot: both(lid), head, lookAt: MESH });
  }
}

/** The way round the terrace's edge: along its sill, then back along its head. */
function rim(all: Section[], step = 0.6) {
  const cable = all.filter(({ side }) => side === "cable");

  const at = (x: number): Station => {
    const u = 34.4 - (x - 267) / PIXELS;
    let i = 1;

    while (i < cable.length - 1 && cable[i].u > u) i++;
    const [a, b] = [cable[i - 1], cable[i]];

    return between(a, b, clamp((a.u - u) / (a.u - b.u)));
  };

  const u = (x: number) => 34.4 - (x - 267) / PIXELS;
  const sill: { x: number; station: Station; y: number }[] = [];
  const head: typeof sill = [];
  const pixels = step * PIXELS;

  for (let x = PARTS - 20; x < EYE[1]; x += x > 2150 ? pixels / 3 : pixels)
    sill.push({ x, station: at(x), y: wave(u(x)) });
  sill.push({ x: EYE[1], station: at(EYE[1]), y: wave(u(EYE[1])) });

  for (let x: number = EYE[0]; x < EYE[1]; x += x > 2190 ? pixels / 4 : pixels)
    head.push({ x, station: at(x), y: lid(u(x)) });

  return { sill, head: head.reverse(), at, u };
}

/** How far in the terrace's own glass is, by the drawing's pixels. */
const terraceDepth = curve([
  [1161, 0.4],
  [1400, 1.6],
  [1700, 3.6],
  [2000, 4.2],
  [2263, 3.2],
]);

function terrace(b: ModelBuilder, glass: PaneBuilder, all: Section[]) {
  const { sill, head, at, u } = rim(all);

  // The black band that comes down off the roof, round the eye and back.
  const band = [...sill, ...head];

  const strip = band.map(({ station, y }, i) => {
    const before = band[Math.max(i - 1, 0)];
    const after = band[Math.min(i + 1, band.length - 1)];
    const across = (after.x - before.x) / PIXELS;
    const up = after.y - before.y;
    const length = Math.hypot(across, up) || 1;
    // Square to the way it's going, on the wall: into the opening.
    const [s, t] = [(-up / length) * 0.17, (across / length) * 0.17];
    const moved = (k: number) => at(band[i].x + k * s * PIXELS);

    return { station, y, inner: moved(1), outer: moved(-1), t };
  });

  b.use(EDGE);

  for (let i = 1; i < strip.length; i++) {
    const loop = ({ inner, outer, y, t }: (typeof strip)[number]): Vec[] => [
      from(outer, 0.16, y - t),
      from(inner, 0.16, y + t),
      from(inner, -0.25, y + t),
      from(outer, -0.25, y - t),
    ];

    b.loft([loop(strip[i - 1]), loop(strip[i])], { caps: false });
  }

  // Its floor, ceiling, glass and the room behind.
  const stops: number[] = [];

  for (let x: number = EYE[0]; x <= EYE[1]; x += PANE * PIXELS) stops.push(x);
  const under = (x: number) => Math.max(wave(u(x)), TERRACE);

  for (let i = 1; i < stops.length; i++) {
    const [x, w] = [stops[i - 1], stops[i]];
    const [p, q] = [at(x), at(w)];
    const [d, e] = [terraceDepth(x), terraceDepth(w)];
    const [lp, lq] = [lid(u(x)), lid(u(w))];
    const down: Vec = from(p, -2, -50);
    const above: Vec = from(p, -2, 80);

    b.use(0x6a6a6a).quad(
      down,
      from(p, -0.2, under(x)),
      from(q, -0.2, under(w)),
      from(q, -e - 9, under(w) - 0.02),
      from(p, -d - 9, under(x) - 0.02)
    );
    b.use(0x161616).quad(
      above,
      from(p, -0.2, lp),
      from(q, -0.2, lq),
      from(q, -e, 20.7),
      from(p, -d, 20.7)
    );
    b.use(INSIDE).quad(
      above,
      from(p, -d, 20.7),
      from(q, -e, 20.7),
      from(q, -e - 9, 20.7),
      from(p, -d - 9, 20.7)
    );
    // Along the head, and along the top of the glass.
    b.use(LAMP_OFF, LAMP);

    line(b, from(p, -0.35, lp - 0.12), from(q, -0.35, lq - 0.12), 0.07);
    line(b, from(p, -d + 0.15, 20.62), from(q, -e + 0.15, 20.62), 0.05);

    glass.bay(p, q, {
      bay: i,
      off: -(d + e) / 2,
      foot: [under(x), under(w)],
      head: [20.7, 20.7],
      sill: 18.12,
      rise: 3.4,
      lookAt: CLEAR,
    });

    if (x > 1516 && x < 2170)
      glass.bay(p, q, {
        bay: i,
        off: -0.45,
        foot: [TERRACE, TERRACE],
        head: [15.65, 15.65],
        lookAt: { ...CLEAR, day: 0.18, night: 0.1 },
      });
  }

  lamps(b, stops.map(at), [-6, -8.5], 20.6, 2);
  backWall(b, stops.map(at), -12.5, [TERRACE, 20.7], 0.3);
}

/** A thin square bar, for a line of light. */
function line(b: ModelBuilder, p: Vec, q: Vec, half: number) {
  b.loft(
    [p, q].map(([x, y, z]): Vec[] => [
      [x, y - half, z],
      [x + half, y, z + half],
      [x, y + half, z],
      [x - half, y, z - half],
    ])
  );
}

/** Downlights in a ceiling, one in every `every` bays and as far in as `rows`. */
function lamps(
  b: ModelBuilder,
  stations: Station[],
  rows: number[],
  y: number,
  every: number,
  size = 0.17
) {
  b.use(LAMP_OFF, LAMP);

  stations.forEach((station, i) => {
    rows.forEach((off, k) => {
      if ((i + k) % every) return;
      const [x, , z] = from(station, off, y);

      b.box([x - size, y - 0.12, z - size], [x + size, y, z + size]);
    });
  });
}

/** A wall behind a run of glass, in panels lit by the lamps before it. */
function backWall(
  b: ModelBuilder,
  stations: Station[],
  off: number,
  [low, high]: [number, number],
  glow: number
) {
  const front = (s: Station) => from(s, off - 5, (low + high) / 2);

  for (let i = 1; i < stations.length; i++) {
    const [p, q] = [stations[i - 1], stations[i]];
    // Never quite the same twice, as rooms aren't.
    const roll = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    const shade = Math.round((0.3 + 0.35 * roll) * 255);

    const [foot, head] = [1.35, 0.5].map((k) =>
      Math.round(255 * Math.min(glow * k * (0.55 + 0.9 * roll), 1))
    );

    const middle = low + (high - low) * 0.45;

    for (const [from0, to, lit] of [
      [low, middle, foot],
      [middle, high, head],
    ])
      b.use(shade * 0x010101, lit * 0x010101).quad(
        front(p),
        from(p, off, from0),
        from(q, off, from0),
        from(q, off, to),
        from(p, off, to)
      );
  }
}

/** A floor or ceiling, as a slab from `near` to `far` in. */
function slab(
  b: ModelBuilder,
  stations: Station[],
  near: number,
  far: number,
  y: number,
  thick: number
) {
  b.use(SLAB);

  for (let i = 1; i < stations.length; i++) {
    const [p, q] = [stations[i - 1], stations[i]];

    b.loft(
      [p, q].map((s): Vec[] => [
        from(s, near, y),
        from(s, near, y - thick),
        from(s, far, y - thick),
        from(s, far, y),
      ]),
      { caps: i === 1 || i === stations.length - 1 }
    );
  }
}

/** The canopy's lip, the hull under it, and the ground floor's glass. */
function hull(b: ModelBuilder, all: Section[]) {
  for (let i = 1; i < all.length; i++) {
    const pair = [all[i - 1], all[i]];

    if (pair.some(({ lip }) => lip < -2.4)) continue;
    const inside = from(pair[0], -4, 60);
    const beneath = from(pair[0], 1, 60);

    const across = (...rows: ((s: Section) => Vec)[]) => {
      for (let k = 1; k < rows.length; k++)
        b.quad(
          beneath,
          rows[k - 1](pair[0]),
          rows[k](pair[0]),
          rows[k](pair[1]),
          rows[k - 1](pair[1])
        );
    };

    const FACE = 0.5;

    b.use(LIP);
    b.quad(
      from(pair[0], 0, -60),
      from(pair[0], -0.1, pair[0].lip + 0.28),
      from(pair[1], -0.1, pair[1].lip + 0.28),
      from(pair[1], pair[1].reach, pair[1].lip),
      from(pair[0], pair[0].reach, pair[0].lip)
    );
    b.quad(
      inside,
      from(pair[0], pair[0].reach, pair[0].lip),
      from(pair[1], pair[1].reach, pair[1].lip),
      from(pair[1], pair[1].reach - 0.1, pair[1].lip - FACE),
      from(pair[0], pair[0].reach - 0.1, pair[0].lip - FACE)
    );

    // From the lip in and down to the arch, bellied like a boat.
    b.use(HULL);
    const steps = 6;

    across(
      ...Array.from({ length: steps + 1 }, (_, k) => (s: Section): Vec => {
        const t = k / steps;
        const top = s.lip - FACE;
        const low = Math.max(Math.min(s.arch, top - 0.05), DOWN);

        return from(
          s,
          mix(s.reach - 0.12, -s.deep, 1 - (1 - t) ** 1.8),
          mix(top, low, t ** 1.7)
        );
      })
    );

    // The strip of light tucked up behind the lip.
    if (pair.every(({ side }) => side !== "lane")) {
      b.use(LAMP_OFF, LAMP);
      const at = (s: Section) => from(s, s.reach - 0.16, s.lip - FACE - 0.05);
      line(b, at(pair[0]), at(pair[1]), 0.06);
    }

    passage(b, pair[0], pair[1]);
  }
}

/** The way in from Wakefield Street is one, the glass at its far end. */
const throughHull = ({ side, pane }: Section) =>
  side === "wakefield" && pane < 14;

const PASSAGE = 6.5;

function passage(b: ModelBuilder, p: Section, q: Section) {
  if (!throughHull(p) || (p.arch <= FLOOR && q.arch <= FLOOR)) return;
  b.use(0x9a9a9a, 0x5c5c5c);
  b.quad(
    from(p, -4, 60),
    from(p, -p.deep + 0.02, Math.max(p.arch, DOWN)),
    from(q, -q.deep + 0.02, Math.max(q.arch, DOWN)),
    from(q, -PASSAGE, Math.max(q.arch * 0.9, DOWN)),
    from(p, -PASSAGE, Math.max(p.arch * 0.9, DOWN))
  );
}

/** What's under the canopy: glass on a stone plinth, or the dock's doors. */
function ground(
  b: ModelBuilder,
  glass: PaneBuilder,
  p: Section,
  q: Section,
  bay: number
) {
  if (p.side === "lane" && q.side === "lane") {
    b.use(bay % 9 < 6 ? 0x4c4c4c : 0x303030);
    b.quad(
      from(p, -9, 0),
      from(p, -p.deep, DOWN),
      from(q, -q.deep, DOWN),
      from(q, -q.deep, q.arch + 0.2),
      from(p, -p.deep, p.arch + 0.2)
    );

    return;
  }

  if (p.arch <= FLOOR && q.arch <= FLOOR) return;
  const floor = p.side === "wakefield" ? -1.5 : FLOOR;
  const deep = throughHull(p) ? PASSAGE : p.deep;
  const { up } = strays(p, q, ({ arch }) => arch);

  glass.bay(p, q, {
    bay,
    off: -deep,
    foot: [floor, floor],
    head: [Math.max(p.arch + up, floor), Math.max(q.arch + up, floor)],
    lookAt: CLEAR,
  });

  b.use(STONE);
  b.quad(
    from(p, -9, 0),
    from(p, -deep + 0.1, DOWN),
    from(q, -deep + 0.1, DOWN),
    from(q, -deep + 0.1, floor),
    from(p, -deep + 0.1, floor)
  );
  b.use(STONE, 0x4c4c4c);
  b.quad(
    from(p, 0, -60),
    from(p, -deep + 0.1, floor),
    from(q, -deep + 0.1, floor),
    from(q, -deep - 8, floor),
    from(p, -deep - 8, floor)
  );
}

/** The steps up from Cable Street, under its arch. */
function steps(b: ModelBuilder, all: Section[]) {
  const under = all.filter(
    ({ side, u }) => side === "cable" && drawnAt(u) > 1620 && drawnAt(u) < 2300
  );

  b.use(0x8e8e8e);

  for (let k = 0; k < 5; k++)
    for (let i = 1; i < under.length; i++) {
      const [p, q] = [under[i - 1], under[i]];

      const loop = (s: Section): Vec[] => [
        from(s, -2.6, FLOOR - 0.16 * k),
        from(s, 0.35 * k - 0.9, FLOOR - 0.16 * k),
        from(s, 0.35 * k - 0.9, DOWN),
        from(s, -2.6, DOWN),
      ];

      b.loft([loop(p), loop(q)], {
        caps: i === 1 || i === under.length - 1,
      });
    }
}

/** What shows through the glass at night: floors, rooms and their lamps. */
function rooms(b: ModelBuilder, all: Section[]) {
  const cable = all.filter(
    ({ side, u }) => side === "cable" && drawnAt(u) < 2380 && u < 32
  );

  const wakefield = all.filter(
    ({ side, u }) => side === "wakefield" && u < 32 && u > -33
  );

  // Cable Street: one tall foyer, a mezzanine at its east end, the lobby.
  slab(b, cable, -0.4, -10, 7.1, 0.5);
  slab(b, cable, -0.4, -10, 14.5, 0.7);
  slab(
    b,
    cable.filter(({ u }) => drawnAt(u) < 1180),
    -0.4,
    -8,
    10.9,
    0.4
  );
  backWall(b, cable, -10, [7.1, 13.8], 0.5);
  lamps(b, cable, [-2, -4.4, -7], 13.75, 3);
  lamps(
    b,
    cable.filter(({ u }) => drawnAt(u) < 1180),
    [-2.4, -5],
    10.45,
    3
  );
  slab(b, cable, -0.4, -4, 21.6, 0.3);
  backWall(
    b,
    cable.filter(({ u }) => drawnAt(u) < 1100),
    -7,
    [14.5, 21.3],
    0.12
  );
  slab(b, cable, -2.6, -11, 3.4, 0.4);
  backWall(b, cable, -10.6, [FLOOR, 3.1], 0.8);
  lamps(b, cable, [-3.6, -5.6, -8], 3, 3);

  // The stair up the foyer, and the lobby's leaning columns.
  const stair = cable.filter(({ u }) => drawnAt(u) > 960 && drawnAt(u) < 1330);
  b.use(0x8a8a8a, 0x1c1c1c);

  stair.forEach((_, i) => {
    if (!i) return;
    const y = (k: number) => mix(7.3, 11, k / (stair.length - 1));

    b.loft(
      [i - 1, i].map((k): Vec[] => {
        const at = stair[k];
        const h = y(k);

        return [
          from(at, -5, h),
          from(at, -5, h + 1.3),
          from(at, -5.3, h + 1.3),
          from(at, -5.3, h),
        ];
      })
    );
  });
  b.use(0x222222);

  for (let i = 4; i < cable.length - 6; i += 8) {
    const top = from(cable[i], -4.4, 3.2);

    for (const k of [-3, 3])
      b.cylinder(from(cable[i + k], -4.4, FLOOR), top, 0.22);
    b.cylinder(
      from(cable[i], -4, 7.1),
      from(cable[Math.min(i + 5, cable.length - 1)], -4, 13.8),
      0.2
    );
  }

  // Wakefield Street: floor on floor of rooms with strip lights.
  for (const [y, glow] of [
    [7.1, 0.9],
    [10.8, 0.6],
    [14.5, 0.5],
  ] as const) {
    slab(b, wakefield, -0.4, -9, y, 0.45);
    slab(b, wakefield, -0.4, -9, y + 3.6, 0.3);
    backWall(b, wakefield, -8.8, [y, y + 3.2], glow);
    b.use(LAMP_OFF, LAMP);

    for (let i = 2; i < wakefield.length - 2; i += 3) {
      const [p, q] = [wakefield[i], wakefield[i + 1]];
      line(b, from(p, -3.5, y + 2.7), from(q, -3.5, y + 2.7), 0.07);
      line(b, from(p, -6.5, y + 2.7), from(q, -6.5, y + 2.7), 0.07);
    }
  }

  const shops = wakefield.filter(({ pane }) => pane > 21);
  backWall(b, shops, -9, [-1.5, 2.6], 0.6);
  slab(b, shops, -1.6, -9.2, 2.9, 0.3);
  lamps(b, shops, [-3, -6], 2.5, 3);
}

/** The edge of the roof, the ribbed band behind it, and the flat. */
function roof(b: ModelBuilder, all: Section[]) {
  const deep = ({ side }: Section) => (side === "lane" ? 8.5 : EAVES);

  for (let i = 1; i < all.length; i++) {
    const [p, q] = [all[i - 1], all[i]];

    const loop = (s: Section): Vec[] => [
      from(s, 0.14, s.head - 0.12),
      from(s, 0.14, s.head + 0.2),
      from(s, -0.4, s.head + 0.2),
      from(s, -0.4, s.head - 0.12),
    ];

    b.use(EDGE).loft([loop(p), loop(q)], {
      caps: i === 1 || i === all.length - 1,
    });

    const under = from(p, -30, 10);
    const lane = p.side === "lane" && q.side === "lane";

    const rows: ((s: Section) => Vec)[] = lane
      ? [
          (s) => from(s, -0.4, s.head),
          (s) => from(s, -0.45, 22.7),
          (s) => from(s, -8.4, 22.7),
          (s) => from(s, -8.5, ROOF),
        ]
      : [
          (s) => from(s, -0.4, s.head),
          // In steps, or it folds where the edge climbs.
          ...Array.from({ length: 13 }, (_, k) => (s: Section): Vec => {
            const t = k / 12;
            const high = Math.max(s.screen, s.head);

            return from(s, -mix(0.75, deep(s), t), mix(high, ROOF, t));
          }),
        ];

    for (let k = 1; k < rows.length; k++) {
      b.use(!lane && k === 1 ? RIBS : ROOFING);
      b.quad(
        lane && k === 1 ? from(p, 5, 23) : under,
        rows[k - 1](p),
        rows[k - 1](q),
        rows[k](q),
        rows[k](p)
      );
    }
  }

  const edge = [
    ...all.map((s) => from(s, -deep(s), ROOF)),
    ...PARTY.slice(1, -1).map(([u, v]): Vec => {
      const [x, z] = turned([u, v]);

      return [x, ROOF, z];
    }),
  ];

  const plan = edge.map(([x, , z]) => new Vector2(x, z));
  b.use(ROOFING);

  for (const [i, j, k] of ShapeUtils.triangulateShape(plan, []))
    b.triangle([edge[i][0], ROOF - 5, edge[i][2]], edge[i], edge[j], edge[k]);

  // The neighbours' sides, whose head follows the roof's edge at each end.
  b.use(PARTY_WALL);
  const [first, last] = [all[0], all[all.length - 1]];

  const edgeOf = (s: Section, off: number, head: number) => {
    const [x, , z] = from(s, off, 0);

    return { at: [x, z], head };
  };

  const top = ({ screen, head }: Section) => Math.max(screen, head) + 0.2;

  const wall = [
    edgeOf(last, 0, top(last)),
    edgeOf(last, -0.75, top(last)),
    edgeOf(last, -EAVES, ROOF + 0.35),
    ...PARTY.slice(1, -1).map((place) => ({
      at: turned(place),
      head: ROOF + 0.35,
    })),
    edgeOf(first, -EAVES, ROOF + 0.35),
    edgeOf(first, -0.75, top(first)),
    edgeOf(first, 0, first.head + 0.2),
  ];

  for (let i = 1; i < wall.length; i++) {
    const [p, q] = [wall[i - 1], wall[i]];

    b.quad(
      [0, 10, 0],
      [p.at[0], DOWN, p.at[1]],
      [q.at[0], DOWN, q.at[1]],
      [q.at[0], q.head, q.at[1]],
      [p.at[0], p.head, p.at[1]]
    );
  }

  // Plant, as the 2025 aerial has it.
  const box = (
    u: number,
    v: number,
    w: number,
    d: number,
    y: number,
    h: number
  ) => {
    const p = turned([u - w / 2, v]);
    const q = turned([u + w / 2, v]);
    board(b, p, q, [y, y + h], d);
  };

  b.use(PLANT);
  box(-5, -13, 2, 5, ROOF, 1.6);
  box(-16, 0, 1.8, 4.6, ROOF, 1.3);
  box(-36, -21, 3.4, 3.4, ROOF, 1.5);
  box(-34, -29, 1.6, 2.4, ROOF, 1);

  for (const v of [-29, -27.4, -10, -7.6, 1, 3.6])
    box(29.6, v, 5, 1.3, 22.7, 1.3);
  box(29.5, 13, 4, 7, 22.7, 1.5);
  box(29.8, 21.5, 3.4, 6, 22.7, 1.5);
}

function signs(b: ModelBuilder, all: Section[]) {
  // Over the doors on Cable Street, and on the hull on Wakefield Street.
  const letters = (
    s: Station,
    q: Station,
    off: number,
    y: number,
    size: number
  ) => {
    const p = from(s, off, y);
    const length = Math.hypot(q.at[0] - s.at[0], q.at[1] - s.at[1]);

    const along: [number, number] = [
      (q.at[0] - s.at[0]) / length,
      (q.at[1] - s.at[1]) / length,
    ];

    const half = (widthOf("TĀKINA") * size) / 2;

    sign(
      b,
      "TĀKINA",
      [p[0] - along[0] * half, p[1], p[2] - along[1] * half],
      along,
      { size, weight: 0.2 }
    );
  };

  b.use(0xd0d0d0, 0x909090);

  const doors = all.findIndex(
    ({ side, u }) => side === "cable" && drawnAt(u) > 2000
  );

  letters(all[doors], all[doors + 1], -1.6, 2.35, 0.75);
  b.use(0x222222);
  const [left, right] = [-2, 3].map((k) => from(all[doors + k], -1.7, 0));
  board(b, [left[0], left[2]], [right[0], right[2]], [2.1, 2.32], 0.5);
  b.use(0xc4c4c4, 0x707070);
  const side = all.find(({ pane }) => pane === 17)!;
  letters(side, all[18], 1.5, 0, 0.72);
  // And its mark before it there: three lines of a wave.
  const tail = all.find(({ pane }) => pane === 14)!;

  for (const y of [0.1, 0.36, 0.62]) {
    const points = Array.from({ length: 13 }, (_, k): Vec => {
      const t = k / 12;
      const s = between(tail, all[15], 0.1 + 1.15 * t);

      return from(s, 1.6, y + 0.07 * Math.sin(t * Math.PI * 3));
    });

    for (let k = 1; k < points.length; k++)
      line(b, points[k - 1], points[k], 0.09);
  }
}

function create() {
  const frames = columns();
  const all = sections(frames);
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  skin(glass, all);
  terrace(b, glass, all);
  hull(b, sections(finely(frames)));

  for (let i = 1; i < all.length; i++)
    if (all[i - 1].lip > -2.4 && all[i].lip > -2.4)
      ground(b, glass, all[i - 1], all[i], i);
  steps(b, all);
  rooms(b, all);
  roof(b, all);
  signs(b, all);

  return { solid: b.build(), glass: glass.build() };
}

export const takina: Civic = {
  id: "takina",
  name: "Tākina",
  osm: 1028184544,
  site: TAKINA.site,
  instead: "building",
  create,
};
