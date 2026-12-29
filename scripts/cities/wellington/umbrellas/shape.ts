import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import type { Place } from "../civic/plan";

const POLE = 0x565656;
const CAP = 0xd0d0d0;

/** Corners of a many-sided ring about (x, z), the first of them at `turn`. */
export const ring = (
  [x, z]: Place,
  y: number,
  radius: number,
  sides: number,
  turn: number
) =>
  Array.from({ length: sides }, (_, i): Vec => {
    const angle = turn + (i / sides) * Math.PI * 2;

    return [x + radius * Math.cos(angle), y, z + radius * Math.sin(angle)];
  });

interface Umbrella {
  at: Place;
  /** The ground its pole stands on, and how high it goes. */
  foot: number;
  top: number;
  cloth: number;
  /** From the pole to its corners, m, and how many it has. */
  radius: number;
  sides: number;
  turn: number;
  /** How far down it comes, and what hangs from its edge, m. */
  fall: number;
  fringe: number;
}

/** An outdoor umbrella: its cloth, the cap on top, the pole and its base. */
export function umbrella(b: ModelBuilder, own: Umbrella) {
  const { at, foot, top, cloth, radius, sides, turn, fall, fringe } = own;
  const edge = top - fall;

  // A little fuller than a cone.
  const outline = [
    ring(at, top, 0.05, sides, turn),
    ring(at, top - fall * 0.42, radius * 0.52, sides, turn),
    ring(at, edge, radius, sides, turn),
  ];

  if (fringe) outline.push(ring(at, edge - fringe, radius, sides, turn));

  b.use(cloth);
  b.loft(outline, { caps: false });

  b.use(CAP);
  b.loft([
    ring(at, top - 0.03, 0.12, 6, turn),
    ring(at, top + 0.04, 0.04, 6, turn),
  ]);

  b.use(POLE);
  b.loft(
    [ring(at, foot - 0.3, 0.028, 5, 0), ring(at, top - 0.05, 0.028, 5, 0)],
    { caps: false }
  );
  b.loft([
    ring(at, foot - 0.2, 0.28, 6, turn),
    ring(at, foot + 0.07, 0.25, 6, turn),
  ]);
}
