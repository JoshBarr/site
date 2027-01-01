import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import type { Court, CourtKind, Thing } from "./plans";

// What stands on a court or a playing field, and where: its net, hoops or
// goals. The sizes are the sports' own, as courts.py has their lines.

/** How far its ends are from its middle, m. */
const ENDS: Partial<Record<CourtKind, number>> = {
  netball: 15.25,
  basketball: 14,
  halfcourt: 7,
  futsal: 19,
  hockey: 45.7,
  football: 50,
  rugby: 50,
  league: 50,
};

/** How long what it's all laid on usually is, m. */
const LONG: Partial<Record<CourtKind, number>> = {
  netball: 30.5,
  basketball: 28,
  halfcourt: 14,
  futsal: 38,
  hockey: 91.4,
  football: 100,
  rugby: 120,
  league: 116,
};

const AT_ENDS = {
  netball: ["ringPost", 0],
  basketball: ["hoop", 0],
  halfcourt: ["hoop", 0],
  futsal: ["goal", 3],
  hockey: ["goal", 3.66],
  football: ["goal", 7.32],
  rugby: ["posts", 10],
  league: ["posts", 10],
} as const satisfies Partial<Record<CourtKind, [Thing[0], number]>>;

/** A junior goal, on a field shorter than this, m. */
const JUNIOR = 75;
const SMALL = 5;

export function onCourt({ kind, at, turn = 0, size, empty }: Court): Thing[] {
  if (empty) return [];
  const radians = (turn * Math.PI) / 180;
  const ahead: Plan = [Math.cos(radians), Math.sin(radians)];

  const place = (x: number): Plan => [
    at[0] + ahead[0] * x,
    at[1] + ahead[1] * x,
  ];

  // Facing along it, as a bearing.
  const along = (450 - turn) % 360;

  if (kind === "tennis") return [["net", ...at, along, 12.8]];

  if (kind === "volleyball") return [["highNet", ...at, along, 10]];

  if (kind === "nets")
    return [["cage", ...at, along, Math.max(8, size?.[0] ?? 20)]];

  if (!(kind in AT_ENDS)) return [];
  // SAFETY: it's in the list, just above.
  const [thing, usual] = AT_ENDS[kind as keyof typeof AT_ENDS];
  const long = size?.[0] ?? Infinity;
  const fit = Math.min(1, (long - 0.5) / LONG[kind]!);
  const end = ENDS[kind]! * fit;

  // A board's out over the court: its post is behind the line.
  const own = kind === "football" && long < JUNIOR ? SMALL : usual;
  const ends = kind === "halfcourt" ? [1] : [-1, 1];

  return ends.map((side): Thing => {
    const back = thing === "hoop" ? -1.2 * side : 0;

    return [
      thing,
      ...place(end * side + back),
      // Each faces the middle.
      side > 0 ? (along + 180) % 360 : along,
      own,
    ];
  });
}
