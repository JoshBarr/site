import { visitors, visitorPanel, type VisitorId } from "./visitors";
import type { Shape } from "./airframes";
import type { Aircraft } from "../../../lib/flights";
import type { Rotor } from "./geometry";
import type { Vec } from "../models/builder";

export type AircraftLevel = "Close" | "Medium" | "Low" | "Far";

export const aircraftThresholds: [number, number, number] = [32, 90, 240];

export function aircraftLevel(px: number): AircraftLevel {
  const [low, medium, close] = aircraftThresholds;

  return px > close
    ? "Close"
    : px > medium
      ? "Medium"
      : px > low
        ? "Low"
        : "Far";
}

function props(
  x: number,
  y: number,
  z: number,
  radius: number,
  blades: number
): Rotor[] {
  return [
    {
      axis: "z",
      hubs: x
        ? [
            [-x, y, z],
            [x, y, z],
          ]
        : [[0, y, z]],
      blades,
      inner: 0.008,
      radius,
      width: x ? 0.004 : 0.007,
      rate: -17,
    },
  ];
}

// Lengths are for the fuselage. Measure the rotor planes from the nose
// and the ground, then convert to the centred coordinates used in flight.
const ec130 = { length: 10.68, span: 10.69, ride: 0.144 };
const h145 = { length: 11.69, span: 10.8, ride: 0.122 };

function helicopter(rescue: boolean): Rotor[] {
  const { length, span } = rescue ? h145 : ec130;

  return [
    {
      axis: "y",
      hubs: [[0, rescue ? 0.154 : 0.162, rescue ? -0.196 : -0.188]],
      blades: rescue ? 5 : 3,
      radius: span / (2 * length),
      inner: 0.016,
      width: rescue ? 0.01 : 0.012,
      rate: -6,
      far: true,
    },
    {
      axis: "x",
      hubs: [[0, rescue ? 0.061 : 0.04, rescue ? 0.4 : 0.405]],
      blades: 10,
      radius: rescue ? 0.048 : 0.046,
      inner: 0.009,
      width: 0.003,
      rate: 29,
    },
  ];
}

export interface Design {
  shape: Shape;
  name: string;
  reference: string;
  length: number;
  span: number;
  ride: number;
  tip: Vec;
  rotors: Rotor[];
  retracts: boolean;
}

const jetRotors: Rotor[] = [];

const standard = {
  a320: {
    shape: "jet",
    name: "Airbus A320",
    reference: "a320",
    length: 37.6,
    span: 35.8,
    ride: 0.104,
    tip: [0.476, 0.073, 0.108],
    rotors: jetRotors,
    retracts: true,
  },
  a321: {
    shape: "jet",
    name: "Airbus A321neo",
    reference: "a321-neo",
    length: 44.5,
    span: 35.8,
    ride: 0.088,
    tip: [0.402, 0.062, 0.109],
    rotors: jetRotors,
    retracts: true,
  },
  atr: {
    shape: "prop",
    name: "ATR 72",
    reference: "atr-72",
    length: 27.2,
    span: 27.05,
    ride: 0.072,
    tip: [0.497, 0.061, -0.055],
    rotors: props(0.149, 0.045, -0.172, 0.072, 6),
    retracts: true,
  },
  dash: {
    shape: "prop",
    name: "Dash 8 Q300",
    reference: "q300-dash",
    length: 25.7,
    span: 27.4,
    ride: 0.076,
    tip: [0.533, 0.065, -0.052],
    rotors: props(0.153, 0.036, -0.182, 0.077, 4),
    retracts: true,
  },
  caravan: {
    shape: "light",
    name: "Sounds Air · Grand Caravan",
    reference: "soundsair-cessna-caravan",
    length: 12.67,
    span: 15.88,
    ride: 0.156,
    tip: [0.627, 0.087, -0.092],
    rotors: props(0, -0.022, -0.46, 0.106, 3),
    retracts: false,
  },
  kingAir: {
    shape: "twin",
    name: "Life Flight · King Air 200",
    reference: "king-air",
    length: 13.36,
    span: 16.61,
    ride: 0.135,
    tip: [0.6216, 0.061, -0.12],
    rotors: props(0.196, -0.019, -0.38, 0.0936, 4),
    retracts: true,
  },
  iwn: {
    shape: "helicopter",
    name: "EC130 B4 · ZK-IWN",
    reference: "zk-iwn",
    ...ec130,
    tip: [0.128, 0.024, 0.197],
    rotors: helicopter(false),
    retracts: false,
  },
  rescue: {
    shape: "helicopter",
    name: "H145 · Westpac Rescue",
    reference: "zk-ixs",
    ...h145,
    tip: [0.109, 0.047, 0.269],
    rotors: helicopter(true),
    retracts: false,
  },
} satisfies Record<string, Design>;

const painted = {
  ...standard,
  C208: {
    ...standard.caravan,
    name: "Sounds Air · Caravan I",
    reference: "caravan-i",
    length: 11.46,
    ride: 0.172,
    tip: [0.693, 0.096, -0.081],
    rotors: props(0, -0.024, -0.456, 0.117, 3),
  },
  tomahawk: {
    shape: "light",
    name: "Piper PA-38 Tomahawk · ZK-WAC",
    reference: "zk-wac",
    length: 7.04,
    span: 10.36,
    ride: 0.177,
    tip: [0.736, 0.005, -0.153],
    rotors: props(0, 0, -0.459, 0.128, 2),
    retracts: false,
  },
  skyhawk: {
    shape: "light",
    name: "Cessna 172N Skyhawk · ZK-EKE",
    reference: "zk-eke",
    length: 8.21,
    span: 11.02,
    ride: 0.154,
    tip: [0.671, 0.103, -0.21],
    rotors: props(0, 0, -0.468, 0.116, 2),
    retracts: false,
  },
  b738: {
    shape: "jet",
    name: "Qantas · 737-800",
    reference: "737-800",
    length: 39.5,
    span: 35.8,
    ride: 0.079,
    tip: [0.453, 0.084, 0.121],
    rotors: jetRotors,
    retracts: true,
  },
  j320: { ...standard.a320, name: "Jetstar · A320", reference: "jetstar-a320" },
  j321: {
    ...standard.a321,
    name: "Jetstar · A321neo",
    reference: "jetstar-a321",
  },
} satisfies Record<string, Design>;

// One high-wing Cessna and one low-wing Cherokee. Variants share
// the cabin, paint and surfaces, changing only the relevant fittings.
const cessna = {
  ...painted.skyhawk,
  name: "Cessna 172 Skyhawk",
  reference: "cessna-172",
};

const cherokee = {
  shape: "light",
  name: "Piper PA-28 Archer",
  reference: "pa-28",
  length: 7.32,
  span: 10.82,
  ride: 0.161,
  tip: [0.739, 0.003, -0.109],
  rotors: props(0, 0, -0.457, 0.132, 2),
  retracts: false,
} satisfies Design;

const trainers = {
  cessna,
  C177: {
    ...cessna,
    name: "Cessna 177 Cardinal",
    length: 8.22,
    span: 10.86,
    tip: [0.661, 0.103, -0.21],
  },
  C185: {
    ...cessna,
    name: "Cessna 185 Skywagon",
    length: 7.92,
    span: 10.97,
    tip: [0.693, 0.103, -0.21],
    rotors: props(0, 0, -0.468, 0.134, 3),
  },
  C182: {
    ...cessna,
    name: "Cessna 182 Skylane",
    length: 8.84,
    span: 10.97,
    tip: [0.62, 0.103, -0.21],
    rotors: props(0, 0, -0.468, 0.114, 3),
  },
  C82R: {
    ...cessna,
    name: "Cessna Skylane RG",
    length: 8.84,
    span: 10.92,
    tip: [0.618, 0.103, -0.21],
    retracts: true,
  },
  cherokee,
  P28R: {
    ...cherokee,
    name: "Piper PA-28R Arrow III",
    length: 8.24,
    tip: [0.657, 0.003, -0.109],
    rotors: props(0, 0, -0.457, 0.117, 2),
    retracts: true,
  },
  PA32: {
    ...cherokee,
    name: "Piper PA-32 Cherokee Six",
    length: 8.5,
    span: 9.98,
    tip: [0.587, 0.003, -0.109],
    rotors: props(0, 0, -0.457, 0.119, 2),
  },
} satisfies Record<string, Design>;

export const fleet = { ...painted, ...trainers, ...visitors };

export type DesignId = keyof typeof fleet;

// SAFETY: fleet is a closed object literal with only string keys.
export const designIds = Object.keys(fleet) as DesignId[];

export function isVisitor(id: string): id is VisitorId {
  return Object.hasOwn(visitors, id);
}

export type TrainerId = keyof typeof trainers;

export function isTrainer(id: string): id is TrainerId {
  return Object.hasOwn(trainers, id);
}

export function trainerFamily(id: DesignId) {
  if (!isTrainer(id)) return null;

  return id === "cherokee" || id === "P28R" || id === "PA32"
    ? "cherokee"
    : "cessna";
}

export const paintIds = designIds.filter(
  (id): id is Exclude<DesignId, TrainerId> | "cessna" | "cherokee" =>
    (isVisitor(id) ? visitorPanel(id) : (trainerFamily(id) ?? id)) === id
);

export function symmetricPaint(id: DesignId) {
  return isVisitor(id) || isTrainer(id);
}

// Full artwork needs two sides for legible lettering. Unlettered aircraft
// share the same panel on both sides.
const finePaint: DesignId[] = ["caravan", "kingAir", "b738", "j320", "j321"];

const standardPaint: DesignId[] = paintIds.filter(
  (id) => id !== "C208" && !symmetricPaint(id) && !finePaint.includes(id)
);

// Sixteen family panels plus eight cabin alternatives. Half-size
// artwork doubles the resolution of the old per-type quarter panels.
const glazing = paintIds.filter(isVisitor);

const rowHeight = 336;
const fineHeight = finePaint.length * rowHeight * 1.5;

export const paintAtlas = {
  rowHeight,
  width: 4000,
  height:
    fineHeight +
    Math.ceil(standardPaint.length / 2) * rowHeight +
    rowHeight / 2,
};

export function paintPanel(id: DesignId, right: boolean) {
  const family = trainerFamily(id);

  if (family)
    return { x: 3000, y: (family === "cessna" ? 4 : 5) * rowHeight, scale: 1 };

  if (id === "C208")
    return {
      x: 3000,
      y: fineHeight - (right ? 1 : 2) * rowHeight * 0.75,
      scale: 0.75,
    };

  if (isVisitor(id)) {
    const slot = glazing.indexOf(visitorPanel(id));

    if (slot < 16)
      return {
        x: 3000 + (slot % 2) * 500,
        y: (Math.floor(slot / 2) * rowHeight) / 2,
        scale: 0.5,
      };

    return {
      x: (slot - 16) * 500,
      y: paintAtlas.height - rowHeight / 2,
      scale: 0.5,
    };
  }

  const fine = finePaint.indexOf(id);
  const side = Number(right);

  if (fine >= 0)
    return { x: side * 1500, y: fine * rowHeight * 1.5, scale: 1.5 };
  const slot = standardPaint.indexOf(id) * 2 + side;

  return {
    x: (slot % 4) * 1000,
    y: fineHeight + Math.floor(slot / 4) * rowHeight,
    scale: 1,
  };
}

// Only the section under the registration changes. Bake three copies in
// the space above the cabin, keeping one pair of atlas panels per design.
export const registrations: Partial<Record<DesignId, string[]>> = {
  kingAir: ["ZK-LFA", "ZK-LFI", "ZK-LFL"],
  C208: ["ZK-PDM", "ZK-SAN"],
  caravan: ["ZK-SAA", "ZK-SAW", "ZK-SAY"],
};

export function registrationIndex(id: DesignId, registration: string | null) {
  const code = registration?.replace("-", "").toUpperCase();

  return registrations[id]?.findIndex((r) => r.replace("-", "") === code) ?? -1;
}

export function registrationPanel(id: DesignId, index: number) {
  if (index < 0 || !registrations[id]?.[index]) return null;
  const [start, end] = id === "kingAir" ? [704, 856] : [622, 756];

  return {
    start,
    end,
    dx: (id === "kingAir" ? 274 : 30) + index * 160 - start,
    dy: 158,
  };
}

type Identity = Pick<Aircraft, "registration"> &
  Partial<Pick<Aircraft, "callsign" | "hex">>;

// Some Wellington reports carry only a callsign or Mode S address.
// Use the observed address when the registration drops out. Do not map
// shared or anonymous addresses such as 000001 to a particular aircraft.
const addresses = new Map(
  Object.entries({
    c80de3: "ZKWAC",
    c80a8a: "ZKSEA",
    c80429: "ZKEKE",
    c82322: "ZKIXS",
    c83353: "ZKIXM",
    c8057b: "ZKIXC",
    c83356: "ZKIXV",
    c832b1: "ZKIGC",
    c82b04: "ZKIMZ",
    c83729: "ZKLRF",
    c83a2f: "ZKNSE",
    c82b24: "ZKMOB",
    c82a12: "ZKRMT",
    c83e9f: "ZKRFB",
    c83ab5: "ZKNYV",
    c83aae: "ZKNYO",
    c82b23: "ZKTCC",
    c82994: "ZKLCM",
    c84872: "ZKWLF",
    c80018: "ZKHUK",
    c8398f: "ZKNJL",
    c82b59: "ZKWUK",
    c83f35: "ZKROW",
    c8000f: "ZKHBZ",
    c80d84: "ZKFWU",
    c80013: "ZKIEP",
    c811de: "ZKPDM",
    c827a6: "ZKNHB",
    c828d3: "ZKSKD",
    c82abe: "ZKECO",
    c80008: "ZKHPZ",
    "7c78b4": "VHX4M",
    "7c78b5": "VHX4N",
    "7c0462": "VHA5G",
  })
);

const overrides = new Map<string, DesignId>([
  ["ZKWAC", "tomahawk"],
  ["ZKSEA", "AGSH"],
  ["ZKEKE", "skyhawk"],
  ["ZKNSE", "cessna"],
  ["ZKTAC", "cessna"],
  ["ZKWUK", "cessna"],
  ["ZKLRF", "cessna"],
  ["ZKNJL", "cessna"],
  ["ZKMOB", "SVNH"],
  ["ZKIMZ", "G2CA"],
  ["ZKRMT", "PA18"],
  ["ZKRFB", "kingAir"],
  ["ZKTCC", "WT9"],
  ["ZKLCM", "RV6"],
  ["ZKWLF", "CL60"],
  ["ZKHUK", "AS50"],
  ["ZKIEP", "AS50"],
  ["ZKROW", "C510"],
  ["ZKHBZ", "EC35"],
  ["ZKFWU", "P46T"],
  ["ZKSKD", "C185"],
  ["ZKECO", "VL3"],
  ["ZKHPZ", "rescue"],
  ["ZKIGC", "rescue"],
  ["ZKIXC", "rescue"],
  ["ZKIXV", "rescue"],
  ["ZKGZO", "AS27"],
  ["ZKNHB", "a320"],
  ["ZKNNG", "a321"],
  ["VHA5G", "j320"],
  ["ZKEAV", "C208"],
]);

function registration(a: Identity) {
  const code =
    a.registration ||
    addresses.get(a.hex?.toLowerCase() ?? "") ||
    a.callsign ||
    "";

  return code.replace(/[-=]/g, "").trim().toUpperCase();
}

function qantas(a: Identity) {
  return registration(a) === "VHVYG" || /^(QFA|QF)\d/.test(a.callsign ?? "");
}

function rescueFlight(a: Identity) {
  const reg = registration(a);

  return (
    reg === "ZKIXS" ||
    reg === "ZKIXM" ||
    a.callsign?.trim().toUpperCase() === "CFL06"
  );
}

// ICAO aliases retain their reported size while sharing a mesh. Keep the
// configurations with different undercarriage or wings as family variants.
export const sharedTypes = new Map(
  Object.entries({
    C150: ["cessna", 7.29],
    C152: ["cessna", 7.24],
    C172: ["cessna", 8.21],
    C180: ["C185", 7.98],
    C206: ["C182", 8.6],
    PA28: ["cherokee", 7.32],
    P28A: ["cherokee", 7.32],
    B731: ["a320", 28.7],
    B732: ["a320", 30.5],
    B733: ["a320", 33.4],
    B734: ["a320", 36.45],
    B735: ["a320", 31],
    B736: ["a320", 31.2],
    B737: ["a320", 33.6],
    B738: ["a320", 39.5],
    B739: ["a320", 42.1],
    B37M: ["a320", 35.6],
    B38M: ["a320", 39.52],
    B39M: ["a320", 42.2],
    B3XM: ["a320", 43.8],
    BCS1: ["a320", 35],
    BCS3: ["a320", 38.7],
    A318: ["a320", 31.4],
    A319: ["a320", 33.8],
    A19N: ["a320", 33.8],
  } satisfies Record<string, [DesignId, number]>)
);

export function aircraftDesign(
  aircraft: Identity & Pick<Aircraft, "type">
): DesignId | null {
  const reg = registration(aircraft);

  // The feed still labels the replacement ZK-IXS as a Hughes 500.
  if (rescueFlight(aircraft)) return "rescue";
  const known = overrides.get(reg);

  if (known) return known;

  if (/^VHX4[A-N]$/.test(reg)) return "a320";

  if (/^ZKNY[ORV]$/.test(reg)) return "P208";

  if (!aircraft.type) {
    if (/^(CFL05|CFL08|CFL35|AMD9)$/.test(reg)) return "rescue";

    if (reg === "WRR03") return "NH90";
  }

  if (reg === "ZKIWN") return "iwn";

  if (reg === "VHVYG") return "b738";

  if (reg === "VHVFV") return "j320";

  if (registrationIndex("kingAir", reg) >= 0) return "kingAir";

  if (registrationIndex("C208", reg) >= 0) return "C208";

  if (registrationIndex("caravan", reg) >= 0) return "caravan";

  const jetstar = /^(JST|JQ)\d/.test(aircraft.callsign ?? "");

  const type = aircraft.type?.trim().toUpperCase() ?? "";

  if (type === "B738" && qantas(aircraft)) return "b738";
  const shared = sharedTypes.get(type);

  if (shared) return shared[0];

  if (isTrainer(type)) return type;

  switch (type) {
    case "PA38":
      return "tomahawk";
    case "A320":
    case "A20N":
      return jetstar ? "j320" : "a320";
    case "A321":
    case "A21N":
      return jetstar ? "j321" : "a321";
    case "AT72":
    case "AT75":
    case "AT76":
      return "atr";
    case "DH8C":
      return "dash";
    case "BE20":
      return "kingAir";
    case "C208":
      return "caravan";
    case "EC30":
      return "iwn";
    case "EC45":
    case "H145":
      return "rescue";
    default:
      return isVisitor(type) ? type : null;
  }
}

// Keep the glazing but omit the operator artwork on unidentified aircraft.
export function showLivery(
  id: DesignId,
  aircraft: Identity & Partial<Pick<Aircraft, "type">>
) {
  const reg = registration(aircraft);
  const { callsign } = aircraft;

  if (symmetricPaint(id)) return false;

  // A shared or category-only jet may carry an ANZ callsign. Check that
  // the type actually matches the operator artwork before applying it.
  if (aircraft.type !== undefined && overrides.get(reg) !== id) {
    const type = aircraft.type?.trim().toUpperCase();

    if (id === "a320" && type !== "A320" && type !== "A20N") return false;

    if (id === "a321" && type !== "A321" && type !== "A21N") return false;
  }

  switch (id) {
    case "tomahawk":
      return reg === "ZKWAC";
    case "skyhawk":
      return reg === "ZKEKE";
    case "b738":
      return qantas(aircraft);
    case "j320":
    case "j321":
      return true;
    case "iwn":
      return reg === "ZKIWN";
    case "rescue":
      return rescueFlight(aircraft) || !!callsign?.startsWith("WPR");
    case "kingAir":
      return registrationIndex(id, reg) >= 0;
    case "C208":
    case "caravan":
      return registrationIndex(id, reg) >= 0 || !!callsign?.startsWith("SDA");
    default:
      return (
        !!callsign?.startsWith("ANZ") || /^ZK(N[HNE]|O[JX]|M[CVZ])/.test(reg)
      );
  }
}
