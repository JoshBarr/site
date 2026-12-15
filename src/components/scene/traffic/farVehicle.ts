import { profiles, type Profile } from "./carProfiles";
import {
  ALUMINIUM,
  BLACK_ROOF,
  Coachwork,
  GLASS,
  PAINT,
  RUBBER,
  TRIM,
  type Point,
} from "./coachwork";
import { vehicles, type Vehicle } from "./vehicles";

// Four corners winding upwards, with independently sloped front and back.
function belt(
  w: number,
  back: number,
  front: number,
  y: number,
  nose = y
): Point[] {
  return [
    [-w, y, back],
    [-w, nose, front],
    [w, nose, front],
    [w, y, back],
  ];
}

function car(b: Coachwork, v: Vehicle, p: Profile) {
  const l = v.length / 2,
    w = v.width / 2;

  const { roof, rear, cowl, sill, nose } = p;

  const back = roof[0][0],
    front = roof.at(-1)![0];

  // Below 22 pixels the grille, wheel wells and roof bevels are subpixel.
  // Join the bonnet and boot to the same straight shoulder as the doors.
  const base = belt(w, -l, l, sill);
  const shoulder = belt(w, -l, l, rear, nose);
  const height = (z: number) => rear + ((nose - rear) * (z + l)) / v.length;
  const windows = belt(w, back, front, height(back), height(front));
  b.strip(base, shoulder, [PAINT, -0.72, PAINT, PAINT]);
  b.quad(PAINT, windows[1], shoulder[1], shoulder[2], windows[2]);
  b.quad(
    v.name === "Hilux" ? TRIM : PAINT,
    shoulder[0],
    windows[0],
    windows[3],
    shoulder[3]
  );

  // Keep the screen breaks and roof colours of the full profile, even
  // when the whole length of the car occupies only a handful of pixels.
  // The van and pickup start with painted metal below the rear window.
  const rearScreen = roof.findIndex((s) => s[5] === true);
  const start = roof.findIndex((s, i) => i > rearScreen && s[5] !== true);
  const end = roof.findIndex((s, i) => i > start && s[5] === true);

  const a = roof[start][0],
    z = roof[end][0];

  const top = w - (v.height - cowl) * p.rake;
  const glass = belt(top, a, z, v.height);

  for (let i = 0; i < windows.length; i++) b.sideGlass(windows[i], glass[i]);
  b.skin(windows, glass, GLASS);
  b.cap(glass, p.blackRoof ? BLACK_ROOF : PAINT);
}

// Below nine pixels use just two instanced silhouettes across the passenger
// fleet. The instance basis restores the original width, height and length.
// A sloping screen and separate roof keep the sky highlight as the car turns.
export function tinyVehicleGeometry(blackRoof: boolean) {
  const b = new Coachwork(false);
  const base = belt(0.5, -0.5, 0.5, 0);
  const shoulder = belt(0.47, -0.5, 0.5, 1, 0.58);
  const roof = belt(0.47, -0.5, 0.07, 1);
  b.strip(base, shoulder, [PAINT, -0.72, PAINT, PAINT]);
  b.triangle(GLASS, shoulder[0], shoulder[1], roof[1]);
  b.triangle(GLASS, shoulder[2], shoulder[3], roof[2]);
  b.quad(GLASS, shoulder[1], shoulder[2], roof[2], roof[1]);
  b.cap(roof, blackRoof ? BLACK_ROOF : PAINT);

  return b.finish();
}

function truck(b: Coachwork, v: Vehicle) {
  const l = v.length / 2;
  const length = v.deckLength ?? v.length - 2.52;
  const end = length - l;

  // At this scale the chassis and load read as one mass. Keep the
  // tank's curved highlights and the different freight finishes.
  if (v.trailer === "Tanker") {
    const tank = (z: number) => b.ring(0, 2.22, z, 1.19, 6, 1.52);
    const rear = tank(-l);
    const front = tank(end);
    b.skin(rear, front, ALUMINIUM);
    b.cap(rear, 0.422, true);
    b.cap(front, 0.422);
  } else {
    const logs = v.trailer === "Logging";
    const tone = logs ? 0.134 : v.trailer ? 0.258 : 0.67;
    const load = belt(1.21, -l, end, logs ? 3.35 : v.height);
    b.strip(belt(1.21, -l, end, 0.55), load, [
      tone,
      tone,
      tone,
      logs ? 0.386 : tone,
    ]);
    b.cap(load, tone);
  }

  const mack = v.tractor === "Mack";
  const h = mack ? 2.915 : v.tractor ? 3.9 : 3.03;
  const front = mack ? l - 1.9 : l;
  const windows = belt(1.19, end, front, 2.04);
  const roof = belt(1.1, end, front - 0.21, h);
  // The back of the cab meets the load. Leave it and the underside open.
  b.strip(belt(1.19, end, front, 0.55), windows, PAINT, false);
  b.strip(windows, roof, GLASS, false);
  b.cap(roof, PAINT);

  if (mack) {
    const bonnet = belt(0.95, front, l, 1.98);
    b.strip(belt(0.95, front, l, 0.55), bonnet, PAINT, false);
    b.cap(bonnet, PAINT);
  }
}

export function farVehicleGeometry(model: number) {
  const v = vehicles[model];
  const b = new Coachwork(false);
  const profile = profiles[v.name];

  if (profile) car(b, v, profile);
  else truck(b, v);

  // One dark triangle per visible tyre, grouping distant bogies.
  const r = v.radius;
  const axles = profile ? v.axles : [v.axles[0], v.axles.at(-1)!];

  for (const z of axles)
    for (const s of [-1, 1]) {
      const x = s * (v.width / 2 + 0.002);
      b.triangle(RUBBER, [x, 0, z - s * r], [x, 1.8 * r, z], [x, 0, z + s * r]);
    }

  return b.finish();
}
