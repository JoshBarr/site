import type { Design } from "./fleet";
import type { Rotor } from "./geometry";

// Length and span in metres, all construction stations in thousandths of
// length. Width is the cabin half-beam. The same dimensions drive the
// planform, lights, prop discs and /models previews.
export type Family =
  | "boat"
  | "high"
  | "utility"
  | "low"
  | "sport"
  | "tandem"
  | "biplane"
  | "crop"
  | "glider"
  | "twin"
  | "commuter"
  | "transport"
  | "business"
  | "airliner"
  | "rotor"
  | "trainerJet";

// Nose station, root chord, leading-edge sweep and tip/root chord ratio.
// Types with unusual wing positions override their family's planform.
type Wing = [nose: number, chord: number, sweep: number, taper: number];

const planforms: Record<Family, Wing> = {
  high: [207, 174, 19, 0.7],
  utility: [294, 193, 6, 0.95],
  low: [302, 211, 51, 0.66],
  sport: [321, 207, 36, 0.72],
  tandem: [324, 191, 22, 0.58],
  biplane: [320, 169, 54, 0.94],
  boat: [340, 126, 26, 0.79],
  crop: [270, 213, 0, 1],
  glider: [301, 113, 67, 0.3],
  twin: [318, 205, 62, 0.63],
  commuter: [354, 195, 77, 0.46],
  transport: [316, 169, 19, 0.7],
  business: [396, 201, 181, 0.39],
  airliner: [300, 214, 239, 0.24],
  trainerJet: [310, 250, 124, 0.51],
  rotor: [717, 90, 19, 0.78],
};

const beams: Partial<Record<Family, number>> = {
  airliner: 1850,
  commuter: 920,
  transport: 1950,
  business: 880,
  tandem: 410,
  glider: 325,
  utility: 665,
};

const windowCounts: Partial<Record<Family, number>> = {
  business: 7,
  commuter: 10,
  utility: 4,
  airliner: 32,
};

// Root and outer chord heights before winglets. Shared by geometry and lights.
export const wingHeights: Record<Family, [number, number]> = {
  high: [98, 110],
  utility: [85, 103],
  low: [-52, 4],
  sport: [-56, -4],
  tandem: [-55, 4],
  biplane: [-49, -15],
  crop: [-39, 2],
  glider: [26, 53],
  boat: [-29, -1],
  twin: [-54, 0],
  commuter: [-43, 12],
  business: [-47, 0],
  airliner: [-30, 29],
  transport: [59, 52],
  trainerJet: [-38, 19],
  rotor: [42, 44],
};

interface Options {
  wing?: Wing;
  tailwheel?: boolean;
  retracts?: boolean;
  tTail?: boolean;
  struts?: boolean;
  spats?: boolean;
  winglets?: boolean;
  radial?: boolean;
  high?: boolean;
  width?: number;
  bladeCount?: number;
  diameter?: number;
  engines?: number;
  station?: number;
  engineX?: number;
  windows?: number;
  ride?: number;
}

export interface Visitor extends Design, Omit<Options, "ride" | "retracts"> {
  family: Family;
  wing: Wing;
  width: number;
  high: boolean;
  engines: number;
  windows: number;
}

function plane(
  name: string,
  family: Family,
  length: number,
  span: number,
  o: Options = {}
): Visitor {
  const jet =
    family === "business" || family === "airliner" || family === "trainerJet";

  const high =
    o.high ??
    (family === "high" || family === "utility" || family === "transport");

  const engines =
    o.engines ??
    (family === "glider"
      ? 0
      : family === "transport"
        ? 4
        : family === "twin" || family === "commuter" || jet
          ? 2
          : 1);

  const shape = jet ? "jet" : engines < 2 ? "light" : high ? "prop" : "twin";

  const width = o.width ?? Math.round((beams[family] ?? 550) / length);
  const wing = o.wing ?? planforms[family];
  const [nose, chord, sweep, taper] = wing;

  const ride =
    o.ride ??
    (family === "glider"
      ? 0.083
      : family === "airliner"
        ? 0.093
        : family === "transport"
          ? 0.1
          : Math.max(0.11, Math.min(0.185, 1.37 / length)));

  const rotors: Rotor[] = [];

  if (!jet && engines) {
    const x = o.engineX ?? (engines === 4 ? 188 : (span * 164) / length);

    const y =
      family === "boat"
        ? 167
        : engines === 1
          ? 0
          : high
            ? width * 0.65
            : -width * 0.23;

    const z =
      o.station ??
      (engines === 1
        ? 39
        : engines === 4
          ? 219
          : family === "commuter"
            ? 183
            : 148);

    const radius = (o.diameter ?? 1.9) / length / 2;
    rotors.push({
      axis: "z",
      blades: o.bladeCount ?? 2,
      inner: 0.008,
      width: radius * 0.055,
      radius,
      rate: -17,
      hubs: (engines === 1
        ? [0]
        : engines === 4
          ? [-x * 2, -x, x, x * 2]
          : [-x, x]
      ).map((dx) => [dx / 1000, y / 1000, z / 1000 - 0.5]),
    });
  }

  const tipY =
    family === "boat"
      ? 76
      : high && family === "twin"
        ? 84
        : wingHeights[family][1];

  return {
    ...o,
    name,
    family,
    length,
    span,
    ride,
    high,
    width,
    shape,
    engines,
    rotors,
    reference: name.toLowerCase().replaceAll(" ", "-"),
    retracts: o.retracts ?? (jet || engines > 1 || family === "glider"),
    wing,
    windows: o.windows ?? windowCounts[family] ?? 2,
    tip: [
      span / (2 * length),
      (tipY + (o.winglets ? 52 : 0)) / 1000,
      (nose + sweep + chord * taper * 0.45) / 1000 - 0.5,
    ],
  };
}

// Fuselage lengths exclude the rotor overhang. Keep the tail hub on the
// correct side for exposed rotors and centred for shrouded fans.
function helicopter(
  name: string,
  length: number,
  span: number,
  blades: number,
  tail: number,
  diameter: number,
  width: number,
  mast: number,
  ride: number,
  wheels = false
): Visitor {
  const duct = tail >= 7;
  const bk = name === "BK117";

  return {
    name,
    length,
    span,
    width,
    ride,
    reference: name.toLowerCase().replaceAll(" ", "-"),
    family: "rotor",
    wing: planforms.rotor,
    shape: "helicopter",
    engines: 1,
    high: false,
    retracts: wheels,
    windows: width > 85 ? 1 : 2,
    tip:
      name === "MD 500E"
        ? [0.121, 0.181, 0.45]
        : bk
          ? [0.12, 0.069, 0.326]
          : [0.121, 0.052, 0.26],
    rotors: [
      {
        axis: "y",
        hubs: [[0, mast, bk ? -0.17 : -0.215]],
        blades,
        inner: 0.018,
        radius: span / (2 * length),
        width: 0.012,
        rate: -6,
        far: true,
      },
      {
        axis: "x",
        hubs: [
          [
            duct ? 0 : -0.032,
            duct ? 0.05 : bk ? 0.151 : 0.08,
            duct ? 0.405 : bk ? 0.495 : 0.449,
          ],
        ],
        blades: tail,
        inner: 0.008,
        radius: diameter / (2 * length),
        width: duct ? 0.003 : 0.007,
        rate: 29,
      },
    ],
  };
}

export const visitors = {
  SA02: plane("Cavalier SA-102.5", "sport", 6.1, 8.23, { diameter: 1.8 }),
  VL3: plane("VL-3 Evolution", "sport", 6.24, 8.44, {
    diameter: 1.7,
    bladeCount: 3,
    retracts: true,
  }),
  CORS: plane("FG-1D Corsair", "tandem", 10.16, 12.5, {
    wing: [268, 254, 86, 0.48],
    retracts: true,
    radial: true,
    diameter: 4.06,
    ride: 0.224,
    bladeCount: 3,
    tailwheel: true,
    width: 83,
  }),
  EC20: helicopter("EC120 Colibri", 9.6, 10, 3, 8, 1, 82, 0.166, 0.162),
  BL8: plane("Super Decathlon", "high", 6.86, 9.75, {
    tailwheel: true,
    width: 52,
    spats: true,
  }),
  PA18: plane("Piper Super Cub", "high", 6.88, 10.73, {
    wing: [214, 208, 8, 0.96],
    tailwheel: true,
    width: 49,
  }),
  AGSH: plane("Glass Goose · ZK-SEA", "boat", 5.9, 8.23, {
    retracts: true,
    station: 527,
    bladeCount: 3,
    diameter: 1.62,
  }),
  HROC: plane("Harmon Rocket II", "tandem", 6.55, 6.65, {
    tailwheel: true,
    spats: true,
    bladeCount: 3,
  }),
  GLIM: plane("DG-808C", "glider", 7.06, 18, { tTail: true, winglets: true }),
  GLF6: plane("Gulfstream G650", "business", 30.41, 30.35, {
    wing: [387, 214, 248, 0.24],
    windows: 8,
    tTail: true,
    winglets: true,
    width: 46,
  }),
  B789: plane("787-9 Dreamliner", "airliner", 62.81, 60.12, {
    ride: 0.085,
    wing: [347, 222, 309, 0.09],
    width: 46,
    windows: 54,
  }),
  P8: plane("Boeing P-8A", "airliner", 39.47, 37.64, {
    wing: [303, 212, 280, 0.15],
    windows: 3,
  }),
  H500: helicopter("MD 500E", 7.01, 8.05, 5, 2, 1.4, 94, 0.193, 0.18),
  EC35: helicopter("Airbus EC135", 10.2, 10.2, 4, 10, 1, 76, 0.172, 0.151),
  GA8: plane("GA8 Airvan", "utility", 8.95, 12.41, {
    width: 77,
    ride: 0.16,
    bladeCount: 3,
    diameter: 2.03,
  }),
  DHC2: plane("DHC-2 Beaver", "utility", 9.22, 14.63, {
    tailwheel: true,
    radial: true,
    bladeCount: 3,
    diameter: 2.59,
  }),
  M9: plane("Maule M-9", "high", 7.21, 10.03, {
    tailwheel: true,
    diameter: 2.03,
  }),
  CRER: plane("RANS S-7 Courier", "high", 7.09, 8.93, {
    wing: [223, 193, 0, 0.97],
    tailwheel: true,
    width: 49,
    diameter: 1.75,
  }),
  SVNH: plane("ICP Savannah", "high", 6.6, 9, {
    wing: [199, 218, 0, 0.96],
    diameter: 1.72,
    bladeCount: 3,
  }),
  SSTL: plane("Just SuperSTOL", "high", 6.6, 9.53, {
    wing: [206, 257, 0, 0.98],
    diameter: 1.83,
    tailwheel: true,
    ride: 0.21,
  }),
  P208: plane("Tecnam P2008", "high", 6.97, 9, {
    width: 84,
    ride: 0.174,
    wing: [298, 198, 5, 0.77],
    diameter: 1.73,
    spats: true,
  }),
  JUNR: plane("Bölkow Junior", "high", 5.79, 8.02, {
    struts: false,
    diameter: 1.65,
  }),
  P46T: plane("Piper Meridian", "low", 9.02, 13.11, {
    windows: 4,
    retracts: true,
    bladeCount: 4,
    diameter: 2.03,
  }),
  BE33: plane("Beech Debonair", "low", 7.95, 10.21, {
    retracts: true,
    bladeCount: 3,
  }),
  BT36: plane("Bonanza B36TC", "low", 8.38, 11.48, {
    retracts: true,
    windows: 3,
    bladeCount: 3,
  }),
  SR22: plane("Cirrus SR22", "low", 7.92, 11.68, {
    width: 81,
    ride: 0.165,
    wing: [311, 172, 24, 0.56],
    spats: true,
    bladeCount: 3,
    diameter: 1.98,
  }),
  S22T: plane("Cirrus SR22T", "low", 7.92, 11.68, {
    width: 81,
    ride: 0.165,
    wing: [311, 172, 24, 0.56],
    spats: true,
    bladeCount: 3,
    diameter: 1.98,
  }),
  DA40: plane("Diamond DA40", "sport", 8.01, 11.94, {
    width: 72,
    ride: 0.139,
    wing: [302, 171, 23, 0.59],
    spats: true,
    tTail: true,
    winglets: true,
    bladeCount: 3,
    diameter: 1.78,
  }),
  HR20: plane("Robin R2160", "sport", 7.09, 8.33, { diameter: 1.85 }),
  SIRA: plane("Tecnam Sierra", "sport", 6.6, 8.6, {
    diameter: 1.74,
    spats: true,
  }),
  PNR3: plane("Pioneer 300", "sport", 6.25, 8.1, {
    diameter: 1.73,
    retracts: true,
  }),
  WT9: plane("WT9 Dynamic", "sport", 6.46, 9, {
    diameter: 1.7,
    bladeCount: 3,
    spats: true,
  }),
  RV6: plane("Van’s RV-6", "sport", 6.15, 7.01, {
    wing: [318, 229, 5, 0.97],
    tailwheel: true,
    spats: true,
    diameter: 1.83,
  }),
  RV7: plane("Van’s RV-7A", "sport", 6.19, 7.62, {
    wing: [319, 228, 5, 0.97],
    spats: true,
    diameter: 1.83,
  }),
  RV12: plane("Van’s RV-12", "sport", 6.27, 8.15, {
    wing: [318, 216, 4, 0.96],
    spats: true,
    diameter: 1.78,
  }),
  MXS: plane("MX Aircraft MXS", "sport", 6.3, 7.32, {
    wing: [334, 242, 92, 0.45],
    tailwheel: true,
    spats: true,
    bladeCount: 3,
    width: 59,
  }),
  DH82: plane("Tiger Moth", "biplane", 7.29, 8.94, {
    wing: [276, 169, 72, 0.95],
    tailwheel: true,
    width: 49,
  }),
  PTS2: plane("Pitts S-2", "biplane", 5.31, 6.1, {
    wing: [329, 181, 0, 0.94],
    tailwheel: true,
    spats: true,
    width: 64,
    bladeCount: 3,
  }),
  CJ6: plane("Nanchang CJ-6", "tandem", 8.46, 10.22, {
    wing: [291, 227, 59, 0.59],
    retracts: true,
    radial: true,
    diameter: 2.4,
  }),
  T6: plane("Harvard", "tandem", 8.84, 12.81, {
    wing: [252, 243, 80, 0.48],
    retracts: true,
    radial: true,
    tailwheel: true,
    diameter: 2.74,
    width: 63,
  }),
  TEX2: plane("T-6C Texan II", "tandem", 10.16, 10.19, {
    width: 47,
    ride: 0.145,
    retracts: true,
    bladeCount: 4,
    diameter: 2.46,
  }),
  STRK: plane("BAC Strikemaster", "trainerJet", 10.27, 11.23, {
    ride: 0.116,
    wing: [308, 235, 24, 0.57],
    engines: 1,
    width: 76,
  }),
  GLID: plane("Schleicher ASW 20", "glider", 6.82, 15, { tTail: true }),
  AS27: plane("Schleicher ASW 27", "glider", 6.55, 15, {
    tTail: true,
    winglets: true,
  }),
  M20P: plane("Mooney M20", "low", 7.52, 11.06, { retracts: true }),
  RV4: plane("Van’s RV-4", "tandem", 6.2, 7.01, {
    wing: [340, 209, 4, 0.98],
    tailwheel: true,
    spats: true,
  }),
  CRES: plane("PAC Cresco", "crop", 11.07, 12.81, {
    bladeCount: 3,
    diameter: 2.54,
    ride: 0.151,
  }),
  FU24: plane("Fletcher FU-24", "crop", 9.7, 12.8, {
    width: 64,
    ride: 0.151,
    bladeCount: 3,
    diameter: 2.29,
  }),
  AEST: plane("Aerostar 601", "twin", 10.61, 11.18, {
    windows: 3,
    bladeCount: 3,
    station: 211,
  }),
  BE55: plane("Baron 55", "twin", 9.09, 11.53, { windows: 3, bladeCount: 3 }),
  BN2P: plane("BN-2 Islander", "twin", 10.86, 14.94, {
    wing: [306, 184, 0, 1],
    high: true,
    windows: 5,
    retracts: false,
    diameter: 2.03,
    station: 207,
  }),
  C404: plane("Cessna Titan", "twin", 12.05, 14.23, {
    windows: 5,
    diameter: 2.29,
    bladeCount: 3,
  }),
  C425: plane("Cessna Conquest I", "twin", 10.93, 13.45, {
    windows: 4,
    diameter: 2.29,
    bladeCount: 3,
  }),
  DA42: plane("Diamond DA42", "twin", 8.56, 13.55, {
    width: 69,
    engineX: 206,
    ride: 0.135,
    wing: [287, 194, 48, 0.5],
    tTail: true,
    winglets: true,
    diameter: 1.9,
    bladeCount: 3,
    station: 188,
  }),
  F406: plane("Reims F406", "twin", 11.89, 15.08, {
    windows: 5,
    bladeCount: 3,
    diameter: 2.29,
  }),
  PA27: plane("Piper Aztec", "twin", 9.52, 11.33, {
    windows: 3,
    diameter: 1.98,
  }),
  PA31: plane("Piper Navajo", "twin", 9.94, 12.4, {
    windows: 4,
    bladeCount: 3,
    diameter: 2.03,
  }),
  PA34: plane("Piper Seneca", "twin", 8.72, 11.85, {
    windows: 3,
    bladeCount: 3,
  }),
  PA44: plane("Piper Seminole", "twin", 8.41, 11.77, { tTail: true }),
  PAY4: plane("Cheyenne 400LS", "commuter", 13.23, 14.55, {
    tTail: true,
    windows: 5,
    diameter: 2.67,
    bladeCount: 4,
  }),
  BE9L: plane("King Air C90", "commuter", 10.82, 15.32, {
    windows: 4,
    diameter: 2.29,
    bladeCount: 4,
    width: 75,
    ride: 0.16,
  }),
  B350: plane("King Air 350", "commuter", 14.22, 17.65, {
    tTail: true,
    winglets: true,
    windows: 7,
    diameter: 2.67,
    bladeCount: 4,
    width: 58,
    ride: 0.13,
  }),
  JS31: plane("Jetstream 31", "commuter", 14.36, 15.85, {
    width: 62,
    engineX: 170,
    ride: 0.148,
    station: 254,
    windows: 8,
    diameter: 2.69,
    bladeCount: 4,
  }),
  JS32: plane("Jetstream 32", "commuter", 14.36, 15.85, {
    width: 62,
    engineX: 170,
    ride: 0.148,
    station: 254,
    windows: 8,
    diameter: 2.69,
    bladeCount: 4,
  }),
  SF34: plane("Saab 340", "commuter", 19.73, 21.44, {
    windows: 12,
    bladeCount: 4,
    diameter: 3.35,
    width: 59,
  }),
  C130: plane("C-130 Hercules", "transport", 29.79, 40.41, {
    windows: 3,
    bladeCount: 4,
    diameter: 4.11,
  }),
  C30J: plane("C-130J-30", "transport", 34.37, 40.41, {
    width: 59,
    ride: 0.09,
    wing: [379, 143, 23, 0.66],
    windows: 4,
    bladeCount: 6,
    diameter: 4.11,
    engineX: 149,
    station: 271,
  }),
  BE40: plane("Beechjet 400", "business", 14.76, 13.26, {
    tTail: true,
    windows: 6,
  }),
  C25A: plane("Citation CJ2", "business", 14.53, 15.19, {
    wing: [359, 188, 84, 0.5],
    tTail: true,
    windows: 6,
  }),
  C25B: plane("Citation CJ3", "business", 15.59, 16.26, {
    wing: [385, 191, 91, 0.5],
    tTail: true,
    windows: 7,
  }),
  C510: plane("Citation Mustang", "business", 12.37, 13.16, {
    width: 71,
    ride: 0.128,
    wing: [391, 191, 88, 0.43],
    tTail: true,
    windows: 3,
  }),
  C680: plane("Citation Sovereign", "business", 19.35, 19.24, {
    wing: [369, 194, 120, 0.47],
    windows: 9,
    width: 52,
  }),
  CL60: plane("Challenger 604", "business", 20.85, 19.61, {
    windows: 7,
    width: 64,
    winglets: true,
    tTail: true,
  }),
  F2TH: plane("Falcon 2000", "business", 20.23, 21.38, {
    windows: 9,
    width: 62,
    winglets: true,
  }),
  F900: plane("Falcon 900", "business", 20.21, 19.33, {
    wing: [375, 223, 220, 0.33],
    engines: 3,
    windows: 12,
    width: 62,
  }),
  GLF5: plane("Gulfstream V", "business", 29.39, 28.5, {
    wing: [383, 202, 231, 0.27],
    windows: 6,
    tTail: true,
    winglets: true,
    width: 44,
  }),
  B752: plane("757-200", "airliner", 47.32, 38.05, {
    wing: [348, 192, 214, 0.22],
    windows: 47,
  }),
  R44: helicopter("Robinson R44", 9.06, 10.06, 2, 2, 1.47, 72, 0.171, 0.16),
  G2CA: helicopter("Guimbal Cabri G2", 6.31, 7.2, 3, 7, 0.6, 98, 0.193, 0.196),
  H269: helicopter("Schweizer 300", 6.76, 8.18, 3, 2, 1.3, 95, 0.196, 0.19),
  AS50: helicopter(
    "AS350 Écureuil",
    10.93,
    10.69,
    3,
    2,
    1.86,
    84,
    0.162,
    0.144
  ),
  BK17: helicopter("BK117", 9.98, 11, 4, 2, 1.96, 86, 0.201, 0.134),
  B06: helicopter("Bell JetRanger", 9.5, 10.16, 2, 2, 1.65, 68, 0.159, 0.152),
  B429: helicopter("Bell 429", 11.68, 10.97, 4, 4, 1.65, 77, 0.169, 0.14),
  A109: helicopter(
    "Agusta A109E",
    11.45,
    11,
    4,
    2,
    1.94,
    68,
    0.15,
    0.154,
    true
  ),
  NH90: helicopter("NH90", 16.13, 16.3, 4, 4, 3.2, 82, 0.168, 0.154, true),
  S76: helicopter(
    "Sikorsky S-76",
    13.22,
    13.41,
    4,
    4,
    2.44,
    75,
    0.154,
    0.152,
    true
  ),
};

export type VisitorId = keyof typeof visitors;

// A single reference airframe per group, also the initial selection in
// the browser. Retain type-specific spans, propulsion and gear in flight.
export const exemplars = {
  high: "P208",
  utility: "GA8",
  low: "SR22",
  sport: "DA40",
  tandem: "TEX2",
  biplane: "DH82",
  crop: "FU24",
  glider: "GLID",
  boat: "AGSH",
  twin: "DA42",
  commuter: "JS32",
  business: "C510",
  airliner: "B789",
  transport: "C30J",
  trainerJet: "STRK",
  rotor: "BK17",
} satisfies Record<Family, VisitorId>;

// Reserve separate window layouts where the reference cabin cannot fit
// the passenger row or where the glazing would overlap a shorter body.
export function visitorPanel(id: VisitorId): VisitorId {
  const d = visitors[id];

  switch (d.family) {
    case "business":
      return d.windows > 7 ? "GLF6" : d.windows > 3 ? "C25B" : "C510";
    case "airliner":
      return id;
    case "commuter":
      return d.windows > 9 ? "SF34" : d.windows < 7 ? "BE9L" : "JS32";
    case "twin":
      return id === "DA42" ? id : "PA31";
    case "rotor":
      return id === "H500" || id === "G2CA" || id === "H269" ? "H500" : "BK17";
    default:
      return exemplars[d.family];
  }
}
