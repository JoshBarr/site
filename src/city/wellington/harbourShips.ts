import type { Vessel } from "../../lib/vessels";
import type {
  Kind,
  Lights,
  ShipSpec,
} from "../../components/scene/vessels/models";
import type { Vec } from "../../components/scene/models/builder";
import {
  ShipBuilder,
  hull,
  house,
  mast,
  funnel,
  WHITE,
  OFF_WHITE,
  DARK,
  CHARCOAL,
  STEEL,
  DECK_GREY,
  GLASS,
  BOXES,
} from "../../components/scene/vessels/shipyard";
import {
  panelMetres,
  panels,
  cellSpan,
  ferryNames,
} from "../../components/scene/vessels/ferryPaint";
import { random } from "../../components/scene/random";

// Approximate dimensions for previews and missing AIS reports. Shapes and
// relative deck heights follow the photographs in plans/vehicles.
function ship(
  name: string,
  kind: Kind,
  length: number,
  beam: number,
  freeboard: number,
  style:
    | "standard"
    | "crane"
    | "highBow"
    | "blue"
    | "highExhaust"
    | "coastalTanker" = "standard"
) {
  return { name, kind, length, beam, freeboard, style };
}

export const fleet = [
  ship("Kaitaki", "passenger", 181, 24, 10, "highBow"),
  ship("Kaiārahi", "passenger", 180, 26, 11),
  ship("Connemara", "passenger", 187, 26, 9, "blue"),
  ship("Livia", "passenger", 186, 26, 9, "blue"),
  ship("Ika Rere", "passenger", 19, 7, 1.68),
  ship("City Cat", "passenger", 14, 5, 1.25),
  ship("Cobar Cat", "passenger", 20, 7, 1.37),
  ship("Tapuhi", "tug", 24, 11, 1.9),
  ship("Tiaki", "tug", 24, 11, 1.9, "highExhaust"),
  ship("Kōkako", "tanker", 79, 15, 3.75, "coastalTanker"),
  ship("Hikitia", "other", 50, 15, 2.1, "crane"),
];

const key = (name: string) =>
  name
    .normalize("NFD")
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .replace(/^(MV|MD|MT|TUG|SS(?=HIKIT))/, "");

const ships = new Map(fleet.map((s) => [key(s.name), s]));

export function harbourShip(name: string | null) {
  const id = key(name ?? "");

  return ships.get(id === "HIKITEA" ? "HIKITIA" : id);
}

// Taranaki Street Wharf, from the 2025 Wellington orthophoto. The crane
// points out of the berth. Zero is a scene-only id, never a live MMSI.
const berthedHikitia: Vessel = {
  mmsi: 0,
  name: "Hikitia",
  position: [1749086.5, 5427596],
  heading: 354.5,
  speed: 0,
  type: 0,
  dimension: null,
  course: null,
  time: 0,
  trail: [],
};

/** Use the home berth between reports, leaving a live ship in its place. */
export function withHikitia(vessels: Vessel[]) {
  const [e, n] = berthedHikitia.position;

  const occupied = vessels.some(
    ({ name, position }) =>
      harbourShip(name)?.name === "Hikitia" ||
      Math.hypot(position[0] - e, position[1] - n) < 25
  );

  return occupied ? vessels : [...vessels, berthedHikitia];
}

export function straitFerry(b: ShipBuilder, s: ShipSpec, name: string): Lights {
  const { length: L, beam: B } = s;
  const w = B / 2;
  const z = (t: number) => L * (t - 0.5);
  const kaitaki = name === "Kaitaki";
  const blue = name === "Connemara" || name === "Livia";
  const livia = name === "Livia";
  const fb = s.freeboard;
  const front = z(kaitaki ? 0.145 : blue ? 0.116 : 0.105);
  const end = z(kaitaki ? 0.465 : blue ? 0.435 : 0.405);
  const boatEnd = end + (kaitaki ? 25 : 16);
  b.sides = 8;

  const edge = hull(b, {
    length: L,
    beam: B,
    freeboard: fb,
    draft: 6,
    entry: blue ? 0.17 : 0.19,
    run: 0.09,
    transom: 0.92,
    rake: L * (blue ? 0.016 : 0.054),
    sheer: 1.6,
    sides: CHARCOAL,
    band: blue ? undefined : [kaitaki ? 2.65 : 2.1, WHITE],
    deck: DECK_GREY,
  });

  // Enclosed vehicle decks, broken by groups of ventilation openings.
  const deck = fb + (blue ? 7.1 : kaitaki ? 3.2 : 2.7);
  const vehicleStart = b.size;
  const aft = blue ? z(0.926) : kaitaki ? boatEnd + 3 : z(0.765);
  house(b, {
    z0: front - 1,
    z1: aft,
    half: w - 0.18,
    y0: fb,
    y1: deck,
    rake: 1,
    color: WHITE,
  });

  // One continuous projection over the flared plating and the inset
  // vehicle deck. Stretch the Interislander layout to each ship's deck.
  b.livery.push({
    sides: [...b.topsides, [vehicleStart, b.size]],
    project(along, height, starboard) {
      const row = (blue ? 2 : 0) + Number(starboard);
      const y = blue ? height : (height * 13.2) / deck;

      return [0.5 + along / L, 1 - (row + 1 - y / panelMetres) / panels];
    },
  });

  if (blue) {
    for (const sign of [-1, 1]) {
      for (const t of [0.317, 0.444, 0.624, 0.727, 0.817]) {
        for (let i = 0; i < 4; i++) {
          const x = sign * (w - 0.13),
            a = z(t) + i * 2.4;

          b.use(GLASS).quad(
            [0, fb + 3, a],
            [x, fb + 1.25, a],
            [x, fb + 1.25, a + 1.8],
            [x, deck - 2, a + 1.8],
            [x, deck - 2, a]
          );
        }
      }
    }
  }

  // Broadside profiles put the bridge roofs about 16%, 13% and 13%
  // of a length above the water, respectively. The vehicle deck and
  // lounges occupy different portions of that height on each ship.
  const decks = kaitaki ? 5 : blue ? 2 : 3;
  const storey = kaitaki ? 2.48 : 2.42;
  const top = deck + decks * storey;

  for (let i = 0; i < decks; i++) {
    const y = deck + i * storey;
    const lounge = kaitaki ? i === 2 || i === 3 : i === decks - 1;
    house(b, {
      z0: front + i * (kaitaki ? 1.12 : 0.68),
      z1: end - i * (blue ? 6 : kaitaki ? 0.65 : 3),
      y0: y,
      y1: y + storey,
      half: w - 0.32 - i * 0.16,
      rake: kaitaki ? 1.12 : 0.68,
      color: WHITE,
      windows: [
        {
          from: lounge ? 0.6 : 0.88,
          to: lounge ? 1.96 : 1.66,
          width: lounge ? 1.43 : 0.62,
          pitch: lounge ? 1.74 : 2.95,
          lit: true,
          front: blue || lounge || (!kaitaki && i > 0),
          back: true,
        },
      ],
    });
  }

  // Steps down to the stern ramp, with the dark opening between the posts.
  const ramp = z(0.972);
  b.use(STEEL).box(
    [-w * 0.72, fb, ramp],
    [w * 0.72, fb + (blue ? 4 : 5.5), ramp + 0.6]
  );

  for (const sign of [-1, 1]) {
    b.use(OFF_WHITE).box(
      [sign * w * 0.71, fb, ramp - 0.5],
      [sign * w * 0.79, fb + 6, ramp + 0.8]
    );
    const x = sign * (w - 0.18);
    const shoulder = blue ? deck : deck + 1;
    b.use(WHITE).slab(
      [
        [x, fb, aft],
        [x, shoulder, aft],
        [x, fb + 0.7, aft + 5],
        [x, fb, aft + 5],
      ],
      [-sign * 0.6, 0, 0]
    );
  }

  if (blue) {
    // Vertical loading ramp and a short casing aft of the sloped funnel.
    b.use(CHARCOAL).box([-w * 0.69, fb, ramp - 3], [w * 0.69, fb + 5.9, ramp]);
    house(b, {
      z0: end - 1,
      z1: boatEnd + 2,
      y0: deck,
      y1: deck + 3.8,
      half: w - 5,
      color: OFF_WHITE,
    });

    for (const sign of [-1, 1]) {
      const x = sign * (w - 0.11);

      for (let i = 0; i < 14; i++) {
        const a = z(0.59) + i * 4;
        b.use(CHARCOAL).quad(
          [0, deck, a],
          [x, deck - 0.98, a],
          [x, deck - 0.98, a + 0.72],
          [x, deck - 0.38, a + 0.72],
          [x, deck - 0.38, a]
        );
      }
    }
  }

  // Projecting bridge wings and reverse-sloped windscreen.
  const bridge = front + (kaitaki ? 4.3 : 0.8);
  house(b, {
    z0: bridge,
    z1: bridge + 7,
    y0: top,
    y1: top + 2.47,
    half: w + 0.45,
    rake: -0.75,
    color: OFF_WHITE,
    windows: [
      {
        from: 0.65,
        to: 2.12,
        pitch: 1.55,
        width: 1.39,
        front: true,
        back: true,
      },
    ],
  });
  b.use(blue ? WHITE : 0x878787).box(
    [-w - 0.8, top + 2.47, bridge - 1.2],
    [w + 0.8, top + 2.95, bridge + 7.35]
  );
  const masthead = mast(b, [0, top + 2.95, bridge + 4], blue ? 9 : 7, 2.45);
  const stack = z(kaitaki ? 0.68 : blue ? (livia ? 0.762 : 0.74) : 0.696);
  const base = blue ? deck : fb;

  let stackStart = b.size;
  let stackEnd: number;

  if (blue || kaitaki) {
    const height = top - base + (blue ? 6.2 : 4.8);
    b.use(OFF_WHITE).box(
      [-w * 0.7, base, stack - 10],
      [w * 0.7, base + height * (blue ? 0.08 : 0.29), stack + 11]
    );
    stackStart = b.size;
    funnel(
      b,
      [0, base + height * (blue ? 0.08 : 0.29), stack],
      height * (blue ? 0.92 : 0.71),
      blue ? 13 : 8.6,
      4.2,
      CHARCOAL,
      blue ? 0.47 : 0.7
    );
    stackEnd = b.size;
  } else {
    for (const sign of [-1, 1])
      funnel(
        b,
        [sign * (w - 2), base, stack],
        top - base + 3,
        4.7,
        1.85,
        CHARCOAL,
        0.78
      );
    stackEnd = b.size;
    b.use(STEEL).box(
      [-w + 2, top + 1.7, stack + 2],
      [w - 2, top + 2.25, stack + 4]
    );
  }

  if (!blue) {
    const height = top - base + (kaitaki ? 4.8 : 3);
    const foot = base + (kaitaki ? height * 0.29 : 0);
    b.livery.push({
      sides: [[stackStart, stackEnd]],
      project(along, y) {
        const rise = y - foot;
        const t = (along - stack - rise * 0.2) / (kaitaki ? 14 : 8);

        return [(4.5 + t) * cellSpan, rise / (base + height - foot) / panels];
      },
    });

    for (let lane = -3; lane <= 3; lane++) {
      for (let a = aft + 1; a < z(0.98) - 13; a += 14.5) {
        if (
          (a < stack + 12 &&
            a + 13 > stack - 11 &&
            (kaitaki ? Math.abs(lane) < 4 : Math.abs(lane) > 2)) ||
          random(s.mmsi + lane * 31 + a) > 0.74
        )
          continue;
        const x = lane * 2.95;
        b.use(DARK).box([x - 1, fb, a + 1], [x + 1, fb + 0.85, a + 12]);
        b.use(BOXES[Math.floor(random(a + lane) * BOXES.length)]).box(
          [x - 1.25, fb + 0.85, a],
          [x + 1.25, fb + 4, a + 13]
        );
      }
    }
  }

  // Recessed boat deck, davits and enclosed rescue boats.
  const boatY = deck + (kaitaki ? 6.6 : blue ? 1.45 : 2.6);
  house(b, {
    z0: end - 2,
    z1: boatEnd,
    y0: deck,
    y1: boatY,
    half: w - 1,
    color: OFF_WHITE,
  });
  house(b, {
    z0: end - 2,
    z1: boatEnd,
    y0: boatY,
    y1: boatY + 3,
    half: w - 4,
    color: STEEL,
  });

  for (const sign of [-1, 1]) {
    const x = sign * (w - 1.9);

    for (const c of kaitaki ? [end + 5.5, end + 17] : [end + 7]) {
      b.use(0x717171).tube(
        [
          [c - 5, 0.25, boatY + 1.7, 0.35],
          [c - 3.6, 1.65, boatY + 1.7, 1.35],
          [c + 4, 1.65, boatY + 1.7, 1.35],
          [c + 5, 0.85, boatY + 1.7, 0.8],
        ],
        x
      );
      b.use(WHITE).box(
        [x - 1, boatY + 2.6, c - 3],
        [x + 1, boatY + 3.15, c + 3]
      );
      b.fittings.push(() => {
        for (const d of [-4, 4]) {
          b.use(WHITE).cylinder(
            [sign * (w - 4), boatY, c + d],
            [x, boatY + 4, c + d],
            0.17
          );
          b.use(DARK).cylinder(
            [x, boatY + 4, c + d],
            [x, boatY + 2, c + d],
            0.055
          );
        }
      });
    }

    if (!blue) {
      b.use(WHITE).box(
        [sign * (w - 0.55), fb, aft],
        [sign * (w - 0.2), fb + 1.6, z(0.96)]
      );
    }
  }

  b.use(DARK).box(
    [-w * 0.68, 1, z(1) - 0.15],
    [w * 0.68, fb - 0.3, z(1) + 0.04]
  );
  b.fittings.push(() => {
    b.sides = 6;
    b.radar(masthead, 1);
    // Raised companionway, navigation aerials and a pair of deck vents.
    house(b, {
      z0: bridge + 8,
      z1: bridge + 16,
      y0: top,
      y1: top + 2.2,
      half: 4,
      color: OFF_WHITE,
      windows: [{ from: 0.8, to: 1.55, pitch: 2.1, width: 0.68 }],
    });

    for (const side of [-1, 1]) {
      b.use(WHITE).cylinder(
        [side * (w - 2), top + 2.95, bridge + 4],
        [side * (w - 2), top + 7, bridge + 4],
        0.055
      );

      for (let j = 0; j < 3; j++) {
        const x = blue || kaitaki ? side * 1.6 : side * (w - 2);
        const y = blue ? top + 6.2 : kaitaki ? top + 4.8 : top + 3;
        const a = stack + (y - base) * 0.2 + (j - 1) * 1.58;
        b.use(DARK).cylinder([x, y - 0.3, a], [x, y + 0.95, a], 0.56);
      }
    }

    // The nameplates sit just proud of the shell and follow its flare.
    const index = ferryNames.indexOf(name);
    const width = name.length * 1.17;
    const y = fb * 0.69;

    for (const centre of blue ? [z(0.224), z(0.88)] : [z(0.82)]) {
      const start = b.size;
      b.use(blue ? CHARCOAL : WHITE);

      for (const sign of [-1, 1]) {
        const corner = (u: number, v: number): Vec => {
          const h = y + v * 1.2;

          return [
            sign * (w * (0.96 + (0.04 * h) / fb) + 0.04),
            h,
            centre + u * width,
          ];
        };

        b.quad(
          [0, y, centre],
          corner(-0.5, -1),
          corner(0.5, -1),
          corner(0.5, 1),
          corner(-0.5, 1)
        );
      }

      b.topsides.push([start, b.size]);
      b.livery.push({
        sides: [[start, b.size]],
        project(along, height, starboard) {
          const u = (along - centre) / width;

          return [
            (index + 0.5 + (starboard ? -u : u)) * cellSpan,
            (0.5 + (height - y) / 6) / panels,
          ];
        },
      });
    }

    for (const sign of [-1, 1]) {
      // Small ports in the forward shell plating.
      if (!blue) {
        for (let i = 0; i < 14; i++) {
          const a = z(0.213) + i * 2.35;
          const y = 4.65;
          const x = sign * (w * (0.96 + (0.04 * y) / fb) + 0.05);
          b.use(GLASS).quad(
            [0, y, a],
            [x, y, a],
            [x, y, a + 0.44],
            [x, y + 0.46, a + 0.44],
            [x, y + 0.46, a]
          );
        }
      }

      // Winches on the foredeck and rows of louvres below the boats.
      b.use(STEEL).cylinder(
        [sign * 2, fb + 1.3, front - 6],
        [sign * 5, fb + 1.3, front - 6],
        1
      );
      b.use(DARK).box(
        [sign * 1.8, fb, front - 7],
        [sign * 5.2, fb + 0.68, front - 5]
      );

      if (!blue) {
        for (let i = 0; i < 7; i++) {
          const x = sign * (w - 0.14),
            a = end + 16 + i * 1.12;

          b.use(STEEL).quad(
            [0, fb, a],
            [x, fb + 0.7, a],
            [x, fb + 0.7, a + 0.86],
            [x, fb + 2.2, a + 0.86],
            [x, fb + 2.2, a]
          );
        }
      }

      b.rail(sign * (w - 1.3), top, bridge + 10, end - 3);
      b.rail(
        sign * (w - 0.5),
        blue ? deck : fb + 1.6,
        blue ? boatEnd : aft,
        z(0.95)
      );
      b.use(WHITE).cylinder(
        [sign * 5, top, front + 17],
        [sign * 5, top + 2, front + 17],
        0.35
      );
      b.tube(
        [
          [-1, 0.4, top + 3, 0.45],
          [0, 1.3, top + 3, 1.3],
          [1, 0.4, top + 3, 0.45],
        ].map(([dz, ...rest]) => [front + 17 + dz, ...rest]),
        sign * 5
      );

      for (let i = 1; i < edge.length && edge[i][2] < front; i++) {
        const [x, y, a] = edge[i],
          [px, py, p] = edge[i - 1];

        b.use(OFF_WHITE).cylinder(
          [sign * px, py + 0.85, p],
          [sign * x, y + 0.85, a],
          0.085
        );
        b.cylinder([sign * x, y, a], [sign * x, y + 0.85, a], 0.07);
        b.use(DARK).cylinder(
          [sign * (x - 0.7), y - 1.5, a],
          [sign * (x + 0.08), y - 1.5, a],
          0.36
        );
      }

      for (let i = 0; i < 6; i++) {
        const a = bridge + 14 + i * 5;
        b.use(OFF_WHITE).box([sign * 3, top, a], [sign * 5, top + 0.75, a + 3]);
      }
    }

    for (let i = -4; i <= 4; i++)
      b.use(STEEL).box(
        [i * 1.7 - 0.1, 1, z(1) + 0.05],
        [i * 1.7 + 0.1, fb - 0.3, z(1) + 0.25]
      );
  });

  return {
    masthead,
    anchor: masthead,
    port: [-w, top + 1, bridge],
    starboard: [w, top + 1, bridge],
    stern: [0, fb + 1, L / 2],
  };
}

export function harbourCat(b: ShipBuilder, s: ShipSpec, name: string): Lights {
  const { length: L, beam: B } = s;

  const electric = name === "Ika Rere",
    cobar = name === "Cobar Cat";

  const w = B / 2,
    y = s.freeboard;

  const front = L * (electric ? -0.322 : -0.32),
    back = L * 0.39;

  const paint = electric ? 0x8d8d8d : 0x474747;

  for (const sign of [-1, 1]) {
    hull(b, {
      length: L,
      beam: B * 0.27,
      x: sign * B * 0.365,
      freeboard: y,
      draft: 0.9,
      entry: electric ? 0.092 : 0.32,
      run: 0.1,
      transom: 0.92,
      rake: electric ? 0.05 : L * 0.054,
      sheer: 0.12,
      sides: electric ? DARK : WHITE,
      band: [0.42, paint],
      deck: WHITE,
    });
    b.use(DARK).box(
      [sign * (w - 0.1), 0.68, front],
      [sign * (w + 0.06), 0.86, L * 0.46]
    );
  }

  b.use(WHITE).box(
    [-w * 0.8, y - 0.46, front - (electric ? 1.5 : 0.45)],
    [w * 0.8, y, back + 0.55]
  );
  const cabin = electric ? 1.92 : cobar ? 1.54 : 1.74;
  const roof = y + cabin;

  if (electric) {
    // Ika Rere has a high forward helm and a lower ribbon of glass in
    // the saloon. The sides turn in at the corners of the windscreen.
    const half = w * 0.96;

    const section = (height: number, width: number, z: number): Vec[] => [
      [width * 0.74, height, z],
      [width, height, z + 1.14],
      [width, height, back],
      [-width, height, back],
      [-width, height, z + 1.14],
      [-width * 0.74, height, z],
    ];

    const lower = section(y, half, front);
    const upper = section(roof, half - 0.1, front - 0.3);
    b.use(paint).loft([lower, upper]);
    const inside: Vec = [0, y + 1, 0];

    // Points on a sloping face, offset slightly for the window seals.
    const pane = (
      a: number,
      d: number,
      u: number,
      v: number,
      tone: number,
      offset: number
    ) => {
      const pt = (t: number, h: number): Vec => {
        const x = lower[a][0] * (1 - t) + lower[d][0] * t;
        const z = lower[a][2] * (1 - t) + lower[d][2] * t;

        return [
          x * (1 - (0.1 * h) / half) + Math.sign(x) * offset,
          y + h * cabin,
          z - 0.3 * h - offset,
        ];
      };

      b.use(tone).quad(
        inside,
        pt(0.02, u),
        pt(0.98, u),
        pt(0.98, v),
        pt(0.02, v)
      );
    };

    for (const [a, d] of [
      [0, 1],
      [5, 0],
      [4, 5],
    ]) {
      pane(a, d, 0.28, 0.995, WHITE, 0.026);
      pane(a, d, 0.39, 0.9, GLASS, 0.06);
    }

    for (let i = -2; i <= 2; i++) {
      const x = i * w * 0.266;
      b.use(OFF_WHITE).cylinder(
        [x, y + 0.37 * cabin, front - 0.19],
        [x, roof, front - 0.384],
        0.039
      );
    }

    for (const sign of [-1, 1]) {
      const face = (
        a: number,
        d: number,
        h: number,
        k: number,
        colour: number,
        offset: number
      ) => {
        const pt = (z: number, v: number): Vec => [
          sign * (half - 0.1 * v + offset),
          y + cabin * v,
          z,
        ];

        b.use(colour).quad(inside, pt(a, h), pt(d, h), pt(d, k), pt(a, k));
      };

      face(front + 1.16, back, 0.73, 1, WHITE, 0.025);
      face(front + 1.29, front + 3.7, 0.41, 0.89, GLASS, 0.052);
      face(front + 3.77, back - 0.19, 0.015, 0.69, GLASS, 0.048);

      for (let z = front + 4; z < back - 0.2; z += 1.45)
        face(z, z + 0.064, 0.015, 0.69, STEEL, 0.065);
      b.use(OFF_WHITE).box(
        [sign * 0.28, roof + 0.16, front + 3],
        [sign * 2, roof + 0.32, back - 1.2]
      );
    }

    b.use(WHITE).slab(section(roof, w * 0.99, front - 0.54), [0, 0.16, 0]);
  } else
    house(b, {
      z0: front,
      z1: back,
      half: w * 0.96,
      y0: y,
      y1: roof,
      rake: 1.41,
      flare: -0.44,
      color: WHITE,
      windows: [
        {
          from: 0.28,
          to: cabin - 0.17,
          pitch: 1.28,
          width: 1.17,
          front: true,
          back: true,
          lit: true,
        },
      ],
    });
  const top = cobar ? roof + 1.08 : roof;

  if (cobar)
    house(b, {
      z0: front + 1.4,
      z1: back - 2,
      half: w * 0.78,
      y0: roof,
      y1: top,
      rake: 1.2,
      flare: -0.6,
      color: WHITE,
      windows: [{ from: 0.1, to: 1.05, pitch: 2, width: 1.94, front: true }],
    });
  const xRoof = w * 0.96 - (electric ? 0 : 0.32);

  if (!electric)
    b.use(paint).box(
      [-xRoof, roof, front + 1],
      [xRoof, roof + 0.16, back + 0.12]
    );

  const masthead = mast(
    b,
    [0, top, front + 3],
    cobar ? 0.49 : electric ? 2.13 : 1.81,
    cobar ? 0.26 : 0.62
  );

  b.fittings.push(() => {
    if (!cobar) b.radar(masthead, 0.29);
    // Sloped brow above the front screen, subtly proud of the glazing.
    const visor = front + 1.41;

    if (!electric)
      b.use(paint).box(
        [-xRoof, roof - 0.12, visor - 0.13],
        [xRoof, roof + 0.02, visor + 0.26]
      );

    for (const sign of [-1, 1]) {
      if (cobar) {
        const panelX = sign * (w + 0.028);
        b.use(OFF_WHITE).quad(
          [0, y, 0],
          [panelX, y - 0.95, front + 0.2],
          [panelX, y - 0.95, front + 1],
          [panelX, y, front + 2.25],
          [panelX, y, front + 1.45]
        );
      }

      b.rail(sign * w * 0.78, y, back, back + 0.55, 0.86);

      // Boarding doors follow the cabin tumblehome.
      const door = front + (back - front) * (electric ? 0.57 : 0.44);

      const panel = (
        a: number,
        d: number,
        low: number,
        high: number,
        offset: number
      ) => {
        const point = (v: number, z: number): Vec => [
          sign * (w * 0.96 - ((electric ? 0.1 : 0.44) * v) / 2.22 + offset),
          y + (v * cabin) / 2.22,
          z,
        ];

        b.quad(
          [0, y + 1, door],
          point(low, a),
          point(low, d),
          point(high, d),
          point(high, a)
        );
      };

      b.use(OFF_WHITE);
      panel(door - 0.64, door + 0.64, 0, 2.16, 0.05);
      b.use(paint);
      panel(door - 0.53, door + 0.53, 0.02, 2.1, 0.065);
      b.use(GLASS);
      panel(door - 0.43, door + 0.43, 0.64, 1.97, 0.08);
      b.use(STEEL).box(
        [sign * (w - 0.34), y - 0.15, door - 0.7],
        [sign * (w + 0.13), y, door + 0.7]
      );

      if (!cobar && !electric)
        b.rail(sign * (xRoof - 0.12), roof + 0.16, front + 2, back, 0.38);

      for (let i = 0; i < (electric ? 3 : 2); i++) {
        const z = front + 3 + i * 2;
        b.use(DECK_GREY).box(
          [sign * 0.23, top + (cobar ? 0 : electric ? 0.32 : 0.16), z],
          [sign * 1.32, top + (electric ? 0.37 : 0.26), z + 1.85]
        );
      }

      b.use(OFF_WHITE).box(
        [sign * 0.85, y, back + 0.55],
        [sign * 1.1, y + 1, back + 0.73]
      );
    }
  });

  return {
    masthead,
    anchor: masthead,
    port: [-xRoof, roof, front + 1],
    starboard: [xRoof, roof, front + 1],
    stern: [0, y + 1, back],
  };
}

// Floating crane. Twin chords taper to the suspended hook at the bow.
export function hikitia(b: ShipBuilder, s: ShipSpec): Lights {
  const { length: L, beam: B } = s;
  const y = 2.1;
  hull(b, {
    length: L,
    beam: B,
    freeboard: y,
    draft: 2,
    entry: 0.09,
    run: 0.18,
    transom: 0.6,
    rake: 0.3,
    sheer: 0.25,
    sides: DARK,
    deck: STEEL,
  });
  house(b, {
    z0: -7,
    z1: 15,
    half: B * 0.39,
    y0: y,
    y1: y + 2.8,
    color: OFF_WHITE,
    windows: [{ from: 1, to: 2, pitch: 2, width: 1, lit: true }],
  });
  house(b, {
    z0: -7,
    z1: 1,
    half: 3,
    y0: y + 2.8,
    y1: 8,
    color: WHITE,
    windows: [{ from: 1, to: 2.6, pitch: 1, width: 0.83, front: true }],
  });
  b.use(DARK).cylinder([0, y + 2.8, 9], [0, 16, 9], 0.82);
  b.sides = 5;
  // Slewing platform, rear counterweight and the operator's elevated cab.
  b.use(STEEL).cylinder([0, 8, 1], [0, 9, 1], 3.2);
  b.use(DARK).box([-3.5, 7.5, 2], [3.5, 10, 5]);
  house(b, {
    z0: -8,
    z1: -4,
    y0: 11,
    y1: 13.8,
    half: 2.2,
    color: STEEL,
    windows: [{ from: 0.9, to: 2.35, pitch: 1, width: 0.87, front: true }],
  });
  b.use(DARK).box([-1.1, 8, -6.8], [1.1, 11, -5]);
  const tip: Vec = [0, 30, -L * 0.49];

  for (const sign of [-1, 1]) {
    const foot: Vec = [sign * 3, 8, 1],
      peak: Vec = [sign * 2.5, 21, 4];

    b.use(DARK).cylinder(foot, peak, 0.37);
    b.cylinder(foot, [sign * 3, 5, 6], 0.45);
    b.cylinder(peak, [sign * 2, 16, -8], 0.28);
    b.cylinder(peak, tip, 0.11);

    const chord = (i: number, upper: boolean): Vec => [
      sign * 3 * (1 - i / 8),
      8 + 2.75 * i + (upper ? Math.sin((Math.PI * i) / 8) * 3.5 : 0),
      1 + ((tip[2] - 1) * i) / 8,
    ];

    for (let i = 0; i < 8; i++) {
      for (const upper of [true, false])
        b.cylinder(chord(i, upper), chord(i + 1, upper), 0.18);
      b.fittings.push(() => {
        b.use(DARK).cylinder(chord(i, true), chord(i + 1, false), 0.085);

        if (i) b.cylinder(chord(i, false), chord(i, true), 0.09);
      });
    }

    b.fittings.push(() => b.rail(sign * (B * 0.46), y, -L * 0.4, L * 0.37));
  }

  b.use(DARK).cylinder(tip, [0, 5, tip[2]], 0.094);
  b.box([-0.38, 4, tip[2] - 0.38], [0.38, 5, tip[2] + 0.38]);
  b.cylinder([-2.5, 21, 4], [2.5, 21, 4], 0.3);

  return {
    masthead: tip,
    anchor: tip,
    port: [-B / 2, y, -4],
    starboard: [B / 2, y, -4],
    stern: [0, y, L / 2],
  };
}
