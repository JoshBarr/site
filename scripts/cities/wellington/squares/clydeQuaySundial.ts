import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import { edge, groundOf, oval } from "./courtenayParts";

// The sundial on the lawn by Clyde Quay's boat harbour, which OpenStreetMap
// calls the Waterloo Bridge Sundial, and the brick kerb and seat along the
// lawn's west side.
//
// Where they are, and the size of the sundial's round paving, are off the
// council's aerial photo of 2025; that it stands about 0.9 m is the lidar's.
// No photo of it turned up: its stone is guessed at from the name, as one of
// the old London bridge's balusters, which have been made into sundials
// elsewhere. The kerb's height is a guess too. It stands 1.4 m west of where it
// should, clear of the promenade, which is drawn that much too wide here.

const ground = groundOf("quay");
const MIDDLE: Plan = [557.8, -616.9];

/** A baluster's outline: how high, and how wide there, m. */
const TURNED: [up: number, radius: number][] = [
  [0.26, 0.2],
  [0.32, 0.2],
  [0.36, 0.13],
  [0.44, 0.2],
  [0.55, 0.22],
  [0.68, 0.17],
  [0.8, 0.11],
  [0.84, 0.17],
  [0.88, 0.18],
];

const sundial: Monument = {
  id: "clydeQuaySundial",
  name: "the sundial by Clyde Quay",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    const h = ground(MIDDLE);

    s.deck(
      oval(MIDDLE, [1.15, 1.15], 0, 20),
      h,
      { foot: h - 0.2, up: 0.1 },
      0x8a8a8a
    );

    const ring = (radius: number, up: number): Vec[] =>
      oval(MIDDLE, [radius, radius], 0, 12).map((p) => s.at(p, h, up));

    s.use(0x9a9a9a);
    s.post(MIDDLE, h, 0.26, 0.5);
    s.b.loft(TURNED.map(([up, radius]) => ring(radius, up)));
    s.b.loft([ring(0.24, 0.88), ring(0.24, 0.96)]);
    s.use(0x4a4a4a).b.loft([ring(0.19, 0.96), ring(0.19, 0.98)]);

    // The gnomon leans south to north, up at Wellington's latitude.
    s.beam(
      s.at([MIDDLE[0], MIDDLE[1] + 0.12], h, 0.97),
      s.at([MIDDLE[0], MIDDLE[1] - 0.1], h, 1.14),
      0.015,
      0.05
    );

    edge(
      s,
      [
        [556.2, -604.6],
        [555.5, -612],
        [554.3, -620.6],
      ],
      ground,
      { wide: 0.45, tall: 0.35, tone: 0x646464, gap: 2 }
    );
    edge(
      s,
      [
        [556.6, -609.9],
        [556.3, -613],
      ],
      ground,
      { wide: 0.95, tall: 0.45, tone: 0x6e6e6e, gap: 2 }
    );

    return s.build();
  },
};

export const clydeQuaySundial: Monument[] = [sundial];
