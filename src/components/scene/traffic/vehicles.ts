// Dimensions in metres, rear to front. The same wheel centres support the
// chassis on the asphalt, size the simulation and drive all mesh LODs.
export interface Vehicle {
  name: string;
  length: number;
  width: number;
  height: number;
  radius: number;
  axles: number[];
  tractor?: "Scania" | "Mack";
  trailer?: "Tanker" | "Container" | "Logging";
  deckLength?: number;
}

const light: Vehicle[] = [
  {
    name: "RAV4",
    length: 4.6,
    width: 1.85,
    height: 1.66,
    radius: 0.36,
    axles: [-1.305, 1.385],
  },
  {
    name: "Prius",
    length: 4.55,
    width: 1.75,
    height: 1.43,
    radius: 0.337,
    axles: [-1.39, 1.3],
  },
  {
    name: "Hilux",
    length: 5.34,
    width: 1.86,
    height: 1.82,
    radius: 0.38,
    axles: [-1.56, 1.53],
  },
  {
    name: "Hiace",
    length: 5.26,
    width: 1.95,
    height: 1.99,
    radius: 0.34,
    axles: [-1.52, 1.69],
  },
  {
    name: "Model 3",
    length: 4.69,
    width: 1.85,
    height: 1.44,
    radius: 0.34,
    axles: [-1.44, 1.44],
  },
  {
    name: "Swift",
    length: 3.82,
    width: 1.735,
    height: 1.515,
    radius: 0.306,
    axles: [-1.322, 1.128],
  },
];

const box: Vehicle = {
  name: "Box truck",
  length: 9.2,
  width: 2.5,
  height: 3.8,
  radius: 0.49,
  axles: [-2.55, 3.27],
};

const rigs: Vehicle[] = [];

for (const tractor of ["Scania", "Mack"] as const) {
  for (const trailer of ["Tanker", "Container", "Logging"] as const) {
    const mack = tractor === "Mack";

    const deckLength =
      trailer === "Logging" ? 15.9 : trailer === "Container" ? 12.32 : 11.5;

    const length = Math.round((deckLength + (mack ? 4.58 : 2.96)) * 100) / 100;
    const nose = length / 2;

    const bogie =
      trailer === "Tanker"
        ? [1.18, 2.62]
        : trailer === "Logging"
          ? [1.04, 2.39, 3.74, 7.91, 11.09]
          : [1.18, 2.46, 3.74];

    const drive = mack ? [6.52, 5.22, 0.86] : [5.05, 1.34];
    rigs.push({
      name: tractor + " · " + trailer,
      tractor,
      trailer,
      deckLength,
      length,
      width: 2.5,
      height: trailer === "Container" ? 3.93 : mack ? 3.72 : 3.9,
      radius: 0.51,
      axles: [...bogie.map((z) => z - nose), ...drive.map((z) => nose - z)],
    });
  }
}

export const vehicles = [...light, box, ...rigs];

export function freightModel(seed: number) {
  if (seed < 0.48) return light.length;

  return light.length + 1 + Math.floor(((seed - 0.48) / 0.52) * rigs.length);
}

export function passengerModel(seed: number) {
  if (seed < 0.24) return 0;

  if (seed < 0.36) return 5; // Swift

  if (seed < 0.57) return 1;

  if (seed < 0.75) return 2;

  // Keep the Model 3's seed range stable and use the Hiace for all vans.
  return seed >= 0.83 && seed < 0.95 ? 4 : 3;
}
