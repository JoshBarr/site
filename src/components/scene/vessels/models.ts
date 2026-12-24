import { modelLOD } from "../assets/modelLOD";
import { random } from "../random";
import type { Vec } from "../models/builder";
import {
  ShipBuilder,
  DECK,
  WHITE,
  OFF_WHITE,
  DARK,
  STEEL,
  DECK_GREY,
  BOXES,
  clamp,
  hull,
  house,
  funnel,
  mast,
  lifeboats,
  fender,
} from "./shipyard";
import {
  harbourShip,
  harbourCat,
  straitFerry,
  craneShip,
} from "../../../city/maritime";

// Detailed ships, for the few close enough to see: each built to its own
// length and beam, bow toward -z, x to starboard, waterline at y = 0. A ship's
// kind picks its design; the harbour's regulars, the Cook Strait ferries,
// have their own. Greys only, as the rest of the scene.

export type Kind =
  | "passenger"
  | "cargo"
  | "tanker"
  | "tug"
  | "pilot"
  | "sailing"
  | "pleasure"
  | "fishing"
  | "other";

export type Point = [number, number, number];

/** Where a ship's lights are: metres in its frame, x starboard, z aft. */
export interface Lights {
  masthead: Point;
  port: Point;
  starboard: Point;
  stern: Point;
  anchor: Point;
}

export interface ShipSpec {
  mmsi: number;
  name: string | null;
  kind: Kind;
  length: number;
  beam: number;
  /** Deck height above the water. */
  freeboard: number;
  /** Where its AIS antenna is, 0 at the bow to 1 at the stern, if known. */
  antenna: number | null;
}

// --- Designs. ---

/** A visiting cruise ship with tiered decks and a single funnel. */
function cruise(b: ShipBuilder, s: ShipSpec): Lights {
  const decks = clamp(Math.round(s.length / 28), 3, 12);
  const { length: L, beam: B, freeboard: fb } = s;
  const along = (f: number) => -L / 2 + f * L;
  b.sides = 8;

  hull(b, {
    length: L,
    beam: B,
    freeboard: fb,
    draft: clamp(L * 0.035, 1, 7),
    entry: 0.24,
    run: 0.14,
    transom: 0.82,
    rake: L * 0.035,
    sheer: fb * 0.15,
    sides: 0x303030,
    deck: DECK_GREY,
    band: [fb * 0.55, WHITE],
  });

  for (let k = 0; k < decks; k++) {
    house(b, {
      z0: along(0.12 + 0.004 * k),
      z1: along(0.86 - 0.015 * k),
      y0: fb + k * DECK,
      y1: fb + (k + 1) * DECK,
      half: (B / 2) * (k < 2 ? 0.98 : 0.92),
      rake: 0.5,
      color: WHITE,
      windows: [
        {
          from: 0.9,
          to: 1.9,
          pitch: 1.8,
          width: 1.3,
          lit: true,
          front: k >= decks - 2,
          back: true,
        },
      ],
    });
  }

  // The bridge on top, its wings out to the ship's sides.
  const top = fb + decks * DECK;
  const front = along(0.1);
  const bridge = { from: 0.9, to: 2.1, pitch: 1.3, width: 1.15 };
  house(b, {
    z0: front,
    z1: front + Math.max(12, L * 0.08),
    y0: top,
    y1: top + DECK,
    half: (B / 2) * 0.8,
    rake: 0.8,
    color: WHITE,
    windows: [{ ...bridge, front: true }],
  });
  house(b, {
    z0: front + 0.5,
    z1: front + 4,
    y0: top,
    y1: top + DECK - 0.3,
    half: B / 2,
    color: WHITE,
    windows: [{ ...bridge, front: true, sides: false }],
  });

  const masthead = mast(b, [0, top + DECK, front + 5], 9, 2.5);
  funnel(
    b,
    [0, fb + (decks - 1) * DECK, along(0.74)],
    10 + DECK,
    L * 0.04,
    B * 0.2,
    0x3d3d3d
  );

  lifeboats(
    b,
    B / 2 - 1.6,
    fb + DECK,
    along(0.24),
    along(0.74),
    clamp(Math.round(L / 40), 2, 6)
  );

  // The stern door.
  b.use(DARK).box(
    [-B * 0.3, 0.8, L / 2 - 0.1],
    [B * 0.3, fb - 0.6, L / 2 + 0.05]
  );

  return {
    masthead,
    port: [-B / 2, top + 1.5, front + 1.5],
    starboard: [B / 2, top + 1.5, front + 1.5],
    stern: [0, fb + 1.5, L / 2],
    anchor: masthead,
  };
}

/** A harbour ferry: two slim hulls, a glassy cabin, wheelhouse on top. */
function catamaran(b: ShipBuilder, s: ShipSpec): Lights {
  const { length: L, beam: B } = s;
  const fb = Math.max(1.2, L * 0.07);
  const w = B * 0.3;
  b.sides = 8;

  for (const sign of [-1, 1]) {
    hull(b, {
      length: L,
      beam: w,
      freeboard: fb,
      draft: 0.9,
      entry: 0.45,
      run: 0.1,
      transom: 0.85,
      rake: L * 0.04,
      sheer: 0.3,
      x: sign * (B / 2 - w / 2),
      sides: WHITE,
      deck: DECK_GREY,
    });
  }

  b.use(WHITE).box(
    [-B / 2 + w * 0.4, fb - 0.5, -L / 2 + L * 0.1],
    [B / 2 - w * 0.4, fb, L / 2 - L * 0.02]
  );

  const cabin = 2.3;
  house(b, {
    z0: -L / 2 + L * 0.17,
    z1: L / 2 - L * 0.2,
    y0: fb,
    y1: fb + cabin,
    half: (B / 2) * 0.96,
    rake: 0.8,
    color: WHITE,
    windows: [
      {
        from: 0.85,
        to: 2,
        pitch: 1.3,
        width: 1.15,
        lit: true,
        front: true,
        back: true,
      },
    ],
  });

  const front = -L / 2 + L * 0.22;
  house(b, {
    z0: front,
    z1: -L / 2 + L * 0.42,
    y0: fb + cabin,
    y1: fb + cabin + 1.8,
    half: (B / 2) * 0.55,
    rake: 0.5,
    color: WHITE,
    windows: [{ from: 0.7, to: 1.55, pitch: 0.9, width: 0.8, front: true }],
  });

  // Rails round the open top deck.
  b.use(OFF_WHITE);
  const rail = fb + cabin + 1;

  for (const sign of [-1, 1]) {
    b.box(
      [sign * (B / 2) * 0.96 - 0.03, rail, -L / 2 + L * 0.42],
      [sign * (B / 2) * 0.96 + 0.03, rail + 0.06, L / 2 - L * 0.2]
    );
  }

  const masthead = mast(b, [0, fb + cabin + 1.8, front + 1.5], 2.5, 0.6);

  return {
    masthead,
    port: [-B / 2, fb + cabin + 1.2, front],
    starboard: [B / 2, fb + cabin + 1.2, front],
    stern: [0, fb + 0.6, L / 2],
    anchor: masthead,
  };
}

/** A harbour tug: high bow, fendered, a flared wheelhouse with all-round glass. */
function tug(b: ShipBuilder, s: ShipSpec): Lights {
  const { length: L, beam: B, freeboard: fb } = s;
  b.sides = 6;

  const edge = hull(b, {
    length: L,
    beam: B,
    freeboard: fb,
    draft: fb * 1.4,
    entry: 0.45,
    run: 0.25,
    transom: 0.7,
    rake: L * 0.03,
    sheer: fb * 0.6,
    sides: 0x1f1f1f,
    deck: STEEL,
  });

  fender(b, edge, clamp(B * 0.044, 0.24, 0.52));
  b.use(DARK).cylinder(
    [-B * 0.19, fb + 0.25, -L * 0.482],
    [B * 0.19, fb + 0.25, -L * 0.482],
    0.53
  );

  const highExhaust = harbourShip(s.name)?.style === "highExhaust";
  const paint = highExhaust ? 0x666666 : 0x787878;
  const house1 = 2.58;
  const front = -L * (highExhaust ? 0.19 : 0.165);
  house(b, {
    z0: front,
    z1: L * 0.195,
    y0: fb,
    y1: fb + house1,
    half: (B / 2) * 0.7,
    color: paint,
    windows: [{ from: 1, to: 1.7, pitch: 1.6, width: 0.7, lit: true }],
  });
  house(b, {
    z0: front + 0.6,
    z1: L * 0.04,
    y0: fb + house1,
    y1: fb + house1 + 2.3,
    half: (B / 2) * 0.5,
    flare: 0.35,
    rake: -0.35,
    color: paint,
    windows: [
      {
        from: 0.8,
        to: 2.1,
        pitch: 1.05,
        width: 0.95,
        front: true,
        back: true,
      },
    ],
  });

  const masthead = mast(b, [0, fb + house1 + 2.3, front + 3.25], 6.6, 1.2);

  // Towing winch aft, and a bitt.
  b.use(STEEL).box([-1.2, fb, L * 0.22], [1.2, fb + 1.4, L * 0.22 + 2]);
  b.cylinder([0, fb, L / 2 - 2.5], [0, fb + 1, L / 2 - 2.5], 0.35);

  const roof = fb + house1 + 2.3;
  b.use(paint).box([-B * 0.3, roof, front], [B * 0.3, roof + 0.24, L * 0.055]);

  for (const sign of [-1, 1]) {
    const x = sign * 0.229 * B;
    const pipe: Vec = [x, roof + (highExhaust ? 0.46 : 0.19), L * 0.092];
    b.use(STEEL).cylinder([x, fb + house1, L * 0.16], pipe, 0.38);
    b.use(DARK).cylinder(pipe, [x, pipe[1] + 0.67, pipe[2]], 0.37);
    b.use(OFF_WHITE).box(
      [x - 0.5, fb + house1, L * 0.126],
      [x + 0.5, fb + house1 + 0.61, L * 0.187]
    );
  }

  b.fittings.push(() => {
    b.radar(masthead, 1);

    for (const sign of [-1, 1]) {
      b.rail(sign * 0.34 * B, fb + house1, front, L * 0.192);
      b.rail(sign * B * 0.28, fb + 0.22, -L * 0.344, front, 0.76);
      b.use(OFF_WHITE).cylinder(
        [sign * 1.4, roof, front + 2],
        [sign * 1.4, roof + 1.1, front + 2],
        0.14
      );
      b.use(STEEL).cylinder(
        [sign * 1.4, roof + 1.1, front + 2],
        [sign * 1.4, roof + 1.1, front + 1.4],
        0.27
      );
      b.rail(sign * 0.43 * B, fb, L * 0.08, L * 0.37, 0.75);
      // Raised coamings around the towing deck and a pair of fairleads.
      b.use(paint).box(
        [sign * 0.42 * B, fb, L * 0.08],
        [sign * 0.45 * B, fb + 0.38, L * 0.37]
      );
      b.use(DARK).cylinder(
        [sign * B * 0.21, fb, L * 0.32],
        [sign * B * 0.21, fb + 0.68, L * 0.32],
        0.19
      );
      b.cylinder(
        [sign * B * 0.21 - 0.28, fb + 0.58, L * 0.32],
        [sign * B * 0.21 + 0.28, fb + 0.58, L * 0.32],
        0.1
      );
      const ladder = front + L * 0.24;

      for (const dz of [-0.29, 0.29]) {
        b.use(WHITE).cylinder(
          [sign * 0.37 * B, fb, ladder + dz],
          [sign * 0.37 * B, fb + house1 + 0.6, ladder + dz],
          0.045
        );
      }

      for (let i = 1; i <= 7; i++) {
        b.cylinder(
          [sign * 0.37 * B, fb + 0.34 * i, ladder - 0.29],
          [sign * 0.37 * B, fb + 0.34 * i, ladder + 0.29],
          0.036
        );
      }

      for (const [x, y, z] of edge.slice(3, 15)) {
        b.use(DARK).cylinder(
          [sign * (x - 0.18), y - 0.38, z],
          [sign * (x + 0.45), y - 0.38, z],
          0.58
        );
        b.use(STEEL).cylinder(
          [sign * (x + 0.44), y - 0.38, z],
          [sign * (x + 0.48), y - 0.38, z],
          0.24
        );
      }
    }

    b.use(DARK).cylinder(
      [-1.4, fb + 1.35, L * 0.26],
      [1.4, fb + 1.35, L * 0.26],
      0.68
    );
    b.use(OFF_WHITE).cylinder(
      [-1.7, fb + 1.35, L * 0.26],
      [-1.4, fb + 1.35, L * 0.26],
      0.86
    );
    b.cylinder([1.4, fb + 1.35, L * 0.26], [1.7, fb + 1.35, L * 0.26], 0.86);
  });

  return {
    masthead,
    port: [-(B / 2) * 0.7, fb + house1 + 1, front + 1],
    starboard: [(B / 2) * 0.7, fb + house1 + 1, front + 1],
    stern: [0, fb + 0.8, L / 2],
    anchor: masthead,
  };
}

/** A pilot launch: fast hull, a cabin amidships, its own colours. */
function pilot(b: ShipBuilder, s: ShipSpec): Lights {
  const { length: L, beam: B, freeboard: fb } = s;
  b.sides = 6;

  const edge = hull(b, {
    length: L,
    beam: B,
    freeboard: fb,
    draft: fb * 0.8,
    entry: 0.42,
    run: 0.1,
    transom: 0.9,
    rake: L * 0.05,
    sheer: fb * 0.4,
    sides: 0x2b2b2b,
    deck: STEEL,
  });

  fender(b, edge, 0.15);
  const front = -L / 2 + L * 0.25;
  const height = 2;
  house(b, {
    z0: front,
    z1: -L / 2 + L * 0.64,
    y0: fb,
    y1: fb + height,
    half: (B / 2) * 0.78,
    rake: 0.9,
    color: 0xcfcfcf,
    windows: [
      {
        from: 0.9,
        to: 1.7,
        pitch: 1,
        width: 0.85,
        lit: true,
        front: true,
      },
    ],
  });

  const masthead = mast(b, [0, fb + height, front + 2], 2.5, 0.6);

  return {
    masthead,
    port: [-(B / 2) * 0.78, fb + 1.6, front + 0.5],
    starboard: [(B / 2) * 0.78, fb + 1.6, front + 0.5],
    stern: [0, fb + 0.5, L / 2],
    anchor: masthead,
  };
}

/** Container lines by the names they give their ships. */
export const CONTAINER_LINES =
  /^(MSC|MAERSK|CMA CGM|APL|ANL|HAPAG|ONE |COSCO|OOCL|EVER|KOTA|SPIL|CSCL|ZIM|HMM|YM |SEASPAN|NORTHERN|SANTA|SAN )/;

/**
 * A ship with its accommodation and funnel aft, where its antenna is, and
 * forward of it containers, hatches and cranes, or a tanker's pipework.
 */
function merchant(b: ShipBuilder, s: ShipSpec): Lights {
  const { length: L, beam: B, freeboard: fb } = s;
  b.sides = 8;

  const containers =
    s.kind === "cargo" && CONTAINER_LINES.test(s.name?.toUpperCase() ?? "");

  hull(b, {
    length: L,
    beam: B,
    freeboard: fb,
    draft: clamp(L * 0.05, 2, 12),
    entry: 0.2,
    run: 0.14,
    transom: 0.75,
    rake: L * 0.025,
    sheer: fb * 0.25,
    sides: s.kind === "tanker" ? 0x2a2a2a : 0x383838,
    deck: s.kind === "tanker" ? 0x6a6a6a : 0x5e5e5e,
  });

  // The bridge where the antenna is; it's mostly on top of it.
  const antenna = clamp(s.antenna ?? 0.85, 0.55, 0.92);
  const front = -L / 2 + antenna * L - 5;
  const back = Math.min(front + Math.max(L * 0.08, 10), L / 2 - 3);
  const height = clamp(L * 0.12, 8, 34);
  const coastalTanker = harbourShip(s.name)?.style === "coastalTanker";
  const decks = coastalTanker ? 4 : Math.max(Math.floor(height / DECK) - 1, 1);

  for (let k = 0; k < decks; k++) {
    house(b, {
      z0: front,
      z1: back,
      y0: fb + k * DECK,
      y1: fb + (k + 1) * DECK,
      half: (B / 2) * (k === decks - 1 ? 1 : 0.8),
      color: WHITE,
      windows: [
        {
          from: 0.9,
          to: 1.8,
          pitch: k === decks - 1 ? 1.4 : 2.6,
          width: 1.1,
          lit: k < decks - 1,
          front: true,
          back: true,
        },
      ],
    });
  }

  const top = fb + decks * DECK;

  const masthead = mast(
    b,
    [0, top, front + 3],
    coastalTanker ? 5.6 : Math.max(height * 0.25, 3),
    2
  );

  if (coastalTanker) {
    b.use(STEEL).box(
      [-B * 0.52, top, front - 0.4],
      [B * 0.52, top + 0.32, back + 0.4]
    );
    b.use(OFF_WHITE).box(
      [-B * 0.39, fb, back],
      [B * 0.39, fb + DECK, L * 0.456]
    );
    b.use(DARK).box(
      [-B * 0.32, fb, -L * 0.41],
      [B * 0.32, fb + 1.4, -L * 0.29]
    );
  }

  const room = L / 2 - back;
  const funnelAt = room > 8 ? back + 4 : back - 4;

  if (room > 8 && decks > 1) {
    house(b, {
      z0: back,
      z1: funnelAt + Math.min(room - 4.2, 5),
      y0: fb,
      y1: top - DECK,
      half: B * 0.29,
      color: OFF_WHITE,
      windows: [{ from: 1, to: 2, pitch: 2, width: 0.8, back: true }],
    });

    for (const sign of [-1, 1]) {
      b.use(STEEL).box(
        [sign * B * 0.39, top - DECK - 0.3, back],
        [sign * B * 0.25, top - DECK, back + 5]
      );
      b.fittings.push(() =>
        b.rail(sign * B * 0.38, top - DECK, back, back + 5)
      );
    }
  }

  funnel(
    b,
    [0, top - DECK, funnelAt],
    Math.max(height * 0.35, 4),
    clamp(L * 0.025, 1.5, 5),
    clamp(B * 0.12, 1, 4),
    0x3d3d3d
  );

  // Forward of the house: cargo, from just abaft the bow.
  const [z0, z1] = [-L / 2 + L * 0.1, front - 2];

  if (containers) {
    const rows = Math.floor((B * 0.92) / 2.5);
    const bays = Math.floor((z1 - z0) / 12.8);

    for (let bay = 0; bay < bays; bay++) {
      if (b.low) {
        const z = z0 + bay * 12.8;
        const tiers = 3 + Math.floor(random(s.mmsi + bay * 101) * 3);
        b.use(BOXES[bay % BOXES.length]).box(
          [-B * 0.44, fb, z],
          [B * 0.44, fb + tiers * 2.6, z + 12.2]
        );
        continue;
      }

      for (let row = 0; row < rows; row++) {
        const seed = s.mmsi + bay * 101 + row * 7;
        const tiers = Math.floor(random(seed) * 6);

        if (tiers === 0) continue;
        const x = (row - (rows - 1) / 2) * 2.5;
        const z = z0 + bay * 12.8;
        b.use(BOXES[Math.floor(random(seed + 1) * BOXES.length)]);
        b.box([x - 1.2, fb, z], [x + 1.2, fb + tiers * 2.6, z + 12.2]);
      }
    }
  } else if (s.kind === "tanker") {
    mast(b, [0, fb, z0 + 2], height * 0.8, 1.2);
    b.fittings.push(() => {
      b.radar(masthead, 0.48);

      for (const sign of [-1, 1]) {
        b.rail(sign * B * 0.45, top, front, back);

        for (const z of [z0 + 7, z1 - 6]) {
          b.use(OFF_WHITE).cylinder(
            [sign * 0.3 * B, fb, z],
            [sign * 0.3 * B, fb + 1, z],
            1.05
          );
          b.use(STEEL).cylinder(
            [sign * 0.3 * B, fb + 1, z],
            [sign * 0.3 * B, fb + 1.2, z],
            1.12
          );
        }
      }

      for (const sign of [-1, 1]) {
        b.rail(sign * B * 0.46, fb, z0 + 5, front);

        for (let z = z0 + 4; z < z1; z += 4) {
          b.use(OFF_WHITE).box([-0.8, fb, z], [0.8, fb + 2, z + 0.15]);
          b.use(STEEL).cylinder(
            [sign * 0.15 * B, fb + 0.6, z],
            [sign * 0.36 * B, fb + 0.6, z],
            0.14
          );
          b.cylinder(
            [sign * 0.36 * B, fb, z],
            [sign * 0.36 * B, fb + 1, z],
            0.17
          );
        }
      }
    });
    b.use(STEEL);
    b.cylinder([0, fb + 1.2, z0], [0, fb + 1.2, z1], clamp(B * 0.02, 0.2, 0.6));

    for (const x of [-B * 0.15, B * 0.15]) {
      b.cylinder(
        [x, fb + 0.6, z0],
        [x, fb + 0.6, z1],
        clamp(B * 0.012, 0.15, 0.4)
      );
    }

    b.use(OFF_WHITE).box([-0.6, fb + 2, z0], [0.6, fb + 2.15, z1]);
    const middle = (z0 + z1) / 2;
    b.use(STEEL).cylinder(
      [B * 0.3, fb, middle],
      [B * 0.3, fb + 5, middle],
      0.4
    );
    b.cylinder(
      [B * 0.3, fb + 5, middle],
      [-B * 0.05, fb + 6.5, middle + 2],
      0.25
    );
  } else {
    // Holds under hatch covers, with a crane between each pair.
    const holds = clamp(Math.round((z1 - z0) / 25), 1, 7);
    const pitch = (z1 - z0) / holds;

    for (let i = 0; i < holds; i++) {
      const z = z0 + i * pitch;
      b.use(0x4e4e4e).box(
        [-B * 0.38, fb, z + 3],
        [B * 0.38, fb + 1.6, z + pitch - 1]
      );

      if (i === 0) continue;
      const foot: Vec = [B * 0.3 * (i % 2 ? 1 : -1), fb, z + 1];
      b.use(OFF_WHITE).cylinder(foot, [foot[0], fb + 9, foot[2]], 0.9);
      b.cylinder(
        [foot[0], fb + 8, foot[2]],
        [-foot[0] * 0.4, fb + 15, foot[2] + pitch * 0.5],
        0.35
      );
    }
  }

  // A foremast near the bow.
  mast(b, [0, fb + 1, -L / 2 + L * 0.05], clamp(L * 0.06, 4, 12), 0);

  return {
    masthead,
    port: [-B / 2, top - 1, front + 1],
    starboard: [B / 2, top - 1, front + 1],
    stern: [0, fb + 1, L / 2],
    anchor: masthead,
  };
}

/** A sailing yacht: low cabin top, mast and boom, stays. */
function yacht(b: ShipBuilder, s: ShipSpec): Lights {
  const { length: L, beam: B, freeboard: fb } = s;
  b.sides = 6;

  hull(b, {
    length: L,
    beam: B,
    freeboard: fb,
    draft: fb * 1.2,
    entry: 0.5,
    run: 0.2,
    transom: 0.75,
    rake: L * 0.08,
    sheer: fb * 0.25,
    sides: WHITE,
    deck: 0xcfcfcf,
  });

  house(b, {
    z0: -L / 2 + L * 0.3,
    z1: -L / 2 + L * 0.66,
    y0: fb,
    y1: fb + Math.max(0.5, L * 0.05),
    half: (B / 2) * 0.55,
    rake: 0.5,
    color: OFF_WHITE,
    windows: [{ from: 0.15, to: 0.35, pitch: 0.9, width: 0.6, lit: true }],
  });

  const foot: Vec = [0, fb, -L / 2 + L * 0.33];
  const height = L * 1.3;
  const top: Vec = [0, fb + height, foot[2]];
  const r = Math.max(0.06, L * 0.007);
  b.use(OFF_WHITE).cylinder(foot, top, r);
  b.cylinder([0, fb + 1.2, foot[2]], [0, fb + 1.3, -L / 2 + L * 0.85], r);
  // The mainsail, furled on its boom.
  b.use(0x7a7a7a).cylinder(
    [0, fb + 1.45, foot[2] + 0.3],
    [0, fb + 1.45, -L / 2 + L * 0.8],
    r * 2
  );

  b.use(STEEL);
  b.cylinder(top, [0, fb + L * 0.03, -L / 2 + 0.2], 0.02);
  b.cylinder(top, [0, fb, L / 2 - 0.2], 0.02);

  return {
    masthead: top,
    port: [-B * 0.3, fb + 0.3, -L / 2 + L * 0.1],
    starboard: [B * 0.3, fb + 0.3, -L / 2 + L * 0.1],
    stern: [0, fb + 0.3, L / 2],
    anchor: top,
  };
}

/** A launch: cabin with a raked windscreen, a flybridge on bigger ones. */
function launch(b: ShipBuilder, s: ShipSpec): Lights {
  const { length: L, beam: B, freeboard: fb } = s;
  b.sides = 6;

  hull(b, {
    length: L,
    beam: B,
    freeboard: fb,
    draft: fb * 0.7,
    entry: 0.45,
    run: 0.1,
    transom: 0.9,
    rake: L * 0.06,
    sheer: fb * 0.35,
    sides: WHITE,
    deck: 0xd8d8d8,
  });

  const front = -L / 2 + L * 0.26;
  const height = Math.max(1.2, L * 0.12);
  house(b, {
    z0: front,
    z1: -L / 2 + L * 0.7,
    y0: fb,
    y1: fb + height,
    half: (B / 2) * 0.82,
    rake: height * 0.8,
    color: WHITE,
    windows: [
      {
        from: height * 0.35,
        to: height * 0.85,
        pitch: 1.1,
        width: 0.95,
        lit: true,
        front: true,
      },
    ],
  });

  let top = fb + height;

  if (L >= 12) {
    // A flybridge: a low screen round an open helm.
    house(b, {
      z0: front + height + 0.5,
      z1: -L / 2 + L * 0.66,
      y0: top,
      y1: top + 0.9,
      half: (B / 2) * 0.7,
      rake: 0.5,
      color: WHITE,
    });
    top += 0.9;
  }

  const masthead = mast(b, [0, top, -L / 2 + L * 0.5], 1.2, 0.3);

  return {
    masthead,
    port: [-(B / 2) * 0.8, fb + 0.3, front],
    starboard: [(B / 2) * 0.8, fb + 0.3, front],
    stern: [0, fb + 0.3, L / 2],
    anchor: masthead,
  };
}

/** A fishing boat or workboat: wheelhouse forward, a gantry over the stern. */
function workboat(b: ShipBuilder, s: ShipSpec): Lights {
  const { length: L, beam: B, freeboard: fb } = s;
  b.sides = 6;
  const fishing = s.kind === "fishing";

  hull(b, {
    length: L,
    beam: B,
    freeboard: fb,
    draft: fb * 1.1,
    entry: 0.4,
    run: 0.15,
    transom: 0.85,
    rake: L * 0.04,
    sheer: fb * 0.5,
    sides: fishing ? 0x4a4a4a : 0x3f3f3f,
    deck: STEEL,
  });

  const front = -L / 2 + L * (fishing ? 0.15 : 0.28);
  const height = Math.max(2.2, L * 0.15);
  house(b, {
    z0: front,
    z1: front + L * 0.27,
    y0: fb,
    y1: fb + height,
    half: (B / 2) * 0.72,
    rake: 0.3,
    color: fishing ? OFF_WHITE : WHITE,
    windows: [
      {
        from: height - 1.2,
        to: height - 0.3,
        pitch: 1,
        width: 0.85,
        front: true,
        lit: true,
      },
    ],
  });

  const masthead = mast(b, [0, fb + height, front + 1.5], 3, 0.8);

  // An A-frame gantry over the stern.
  b.use(STEEL);
  const z = L / 2 - L * 0.06;
  const up = fb + Math.max(3, L * 0.18);

  for (const sign of [-1, 1]) {
    b.cylinder(
      [sign * (B / 2) * 0.75, fb, z],
      [sign * (B / 2) * 0.6, up, z],
      0.15
    );
  }

  b.cylinder([-(B / 2) * 0.6, up, z], [(B / 2) * 0.6, up, z], 0.15);

  return {
    masthead,
    port: [-(B / 2) * 0.72, fb + height - 0.8, front + 0.5],
    starboard: [(B / 2) * 0.72, fb + height - 0.8, front + 0.5],
    stern: [0, fb + 0.6, L / 2],
    anchor: masthead,
  };
}

type Design = (b: ShipBuilder, s: ShipSpec) => Lights;

function designFor({ name, kind, length }: ShipSpec): Design {
  const named = harbourShip(name);

  if (named?.kind === "passenger") {
    const ferry = named.length > 80 ? straitFerry : harbourCat;

    return (b, s) => ferry(b, s, named.name);
  }

  if (named?.style === "crane") return craneShip;

  if (named?.kind === "tanker")
    return (b, s) => merchant(b, { ...s, kind: "tanker", antenna: 0.72 });

  if (named?.kind === "tug") return tug;

  switch (kind) {
    case "passenger":
      // East by West's harbour ferries are catamarans.
      return length >= 80 ? cruise : length < 45 ? catamaran : launch;
    case "cargo":
    case "tanker":
      return length >= 50 ? merchant : workboat;
    case "tug":
      return tug;
    case "pilot":
      return pilot;
    case "sailing":
      return yacht;
    case "pleasure":
      return launch;
    default:
      return workboat;
  }
}

/** A ship's detailed model, and where its lights are on it. */
export function createShipModel(spec: ShipSpec, low = false) {
  const b = new ShipBuilder(low);
  const lights = designFor(spec)(b, spec);

  const mediumCount = b.size;

  if (!low) for (const finish of b.fittings) finish();

  const plated =
    spec.kind === "tug" ||
    spec.kind === "tanker" ||
    spec.kind === "cargo" ||
    (spec.kind === "passenger" && spec.length >= 80);

  const skin =
    harbourShip(spec.name)?.style === "crane"
      ? "riveted"
      : plated
        ? "welded"
        : "smooth";

  return { geometry: b.build(skin), lights, mediumCount };
}

export const shipLOD = modelLOD({
  close: 260,
  medium: 100,
  low: 50,
  far: "impostor",
});

export const { thresholds: shipThresholds, selectPixels: shipLevel } = shipLOD;

/** Inputs affecting geometry, unchanged as new positions come in. */
export function modelKey(s: ShipSpec) {
  return [
    s.mmsi,
    s.kind,
    s.name,
    s.length,
    s.beam,
    s.freeboard,
    s.antenna,
  ].join("|");
}
