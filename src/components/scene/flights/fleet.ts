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

interface Design {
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
    name: "EC130 B4 · ZK-IWN",
    reference: "zk-iwn",
    ...ec130,
    tip: [0.128, 0.024, 0.197],
    rotors: helicopter(false),
    retracts: false,
  },
  rescue: {
    name: "H145 · Life Flight",
    reference: "zk-ixs",
    ...h145,
    tip: [0.109, 0.047, 0.269],
    rotors: helicopter(true),
    retracts: false,
  },
} satisfies Record<string, Design>;

export const fleet = {
  ...standard,
  b738: {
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

export type DesignId = keyof typeof fleet;

export const designIds: DesignId[] = [
  "a320",
  "a321",
  "atr",
  "dash",
  "caravan",
  "kingAir",
  "iwn",
  "rescue",
  "b738",
  "j320",
  "j321",
];

// Small lettering and intricate logos need more texels. Pack
// three standard sides or two higher-resolution ones across each row.
const finePaint: DesignId[] = ["caravan", "kingAir", "b738", "j320", "j321"];
const standardPaint = designIds.filter((id) => !finePaint.includes(id));
const rowHeight = 336;
const standardHeight = Math.ceil((standardPaint.length * 2) / 3) * rowHeight;

export const paintAtlas = {
  rowHeight,
  width: 3000,
  height: standardHeight + finePaint.length * rowHeight * 1.5,
};

export function paintPanel(id: DesignId, right: boolean) {
  const fine = finePaint.indexOf(id);
  const side = Number(right);

  if (fine >= 0)
    return {
      x: side * 1500,
      y: standardHeight + fine * rowHeight * 1.5,
      scale: 1.5,
    };
  const slot = standardPaint.indexOf(id) * 2 + side;

  return {
    x: (slot % 3) * 1000,
    y: Math.floor(slot / 3) * rowHeight,
    scale: 1,
  };
}

// Only the section under the registration changes. Bake three copies in
// the space above the cabin, keeping one pair of atlas panels per design.
export const registrations: Partial<Record<DesignId, string[]>> = {
  kingAir: ["ZK-LFA", "ZK-LFI", "ZK-LFL"],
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

export function aircraftDesign(
  aircraft: Pick<Aircraft, "registration" | "type"> &
    Partial<Pick<Aircraft, "callsign">>
): DesignId | null {
  const reg = aircraft.registration?.replace("-", "").toUpperCase();

  if (reg === "ZKIWN") return "iwn";

  if (reg === "ZKIXS") return "rescue";

  if (reg === "VHVYG") return "b738";

  if (reg === "VHVFV") return "j320";

  if (registrationIndex("kingAir", reg ?? null) >= 0) return "kingAir";

  if (registrationIndex("caravan", reg ?? null) >= 0) return "caravan";

  // These are the shorter 208s, which share the same type code.
  if (reg === "ZKPDM" || reg === "ZKSAN") return null;

  const jetstar = /^(JST|JQ)\d/.test(aircraft.callsign ?? "");

  switch (aircraft.type) {
    case "B738":
      return "b738";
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
      return null;
  }
}

// Keep the glazing but omit the operator artwork on unidentified aircraft.
export function showLivery(
  id: DesignId,
  { callsign, registration }: Pick<Aircraft, "callsign" | "registration">
) {
  const reg = registration?.replace("-", "").toUpperCase() ?? "";

  switch (id) {
    case "b738":
      return reg === "VHVYG" || /^(QFA|QF)\d/.test(callsign ?? "");
    case "j320":
    case "j321":
      return true;
    case "iwn":
      return reg === "ZKIWN";
    case "rescue":
      return reg === "ZKIXS" || !!callsign?.startsWith("WPR");
    case "kingAir":
      return registrationIndex(id, reg) >= 0;
    case "caravan":
      return registrationIndex(id, reg) >= 0 || !!callsign?.startsWith("SDA");
    default:
      return (
        !!callsign?.startsWith("ANZ") || /^ZK(N[HNE]|O[JX]|M[CVZ])/.test(reg)
      );
  }
}
