import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { person, type Pose } from "./figures";
import { finished, Spot } from "./forms";
import type { Monument } from "./types";

// Solace in the Wind, Max Patté's iron figure of 2008, who leans out over the
// harbour from the kerb of the wharf by Te Papa.
//
// His pose is from photos on Wikimedia Commons, from behind and to one side,
// and one from the other side on the Sculpture Trust's page. Where he stands
// is from the council's aerial photo of 2025, moved a metre and a half onto the
// kerb the scene draws, and clear of its bollard. That he's 2 m tall is as
// reported. His face is only roughly his.
//
// z is out over the water.

const IRON = 0x4a4a4a;
const PLATE = 0x3e3e3e;
const KERB = 0xa0a0a0;

/** His chest and hips lead, his arms trail, and his feet stay behind. */
const LEANING: Pose = {
  head: [0, 1.84, 0.5],
  look: [0, 0.18, 0.98],
  neck: [0, 1.64, 0.42],
  chest: [0, 1.44, 0.5],
  waist: [0, 1.16, 0.53],
  hips: [0, 0.98, 0.45],
  shoulders: [
    [-0.215, 1.56, 0.4],
    [0.215, 1.56, 0.4],
  ],
  elbows: [
    [-0.31, 1.24, 0.27],
    [0.31, 1.24, 0.27],
  ],
  wrists: [
    [-0.34, 0.97, 0.22],
    [0.34, 0.97, 0.22],
  ],
  thighs: [
    [-0.095, 0.95, 0.42],
    [0.095, 0.95, 0.42],
  ],
  knees: [
    [-0.09, 0.5, 0.19],
    [0.09, 0.5, 0.21],
  ],
  ankles: [
    [-0.09, 0.1, 0.0],
    [0.09, 0.1, 0.02],
  ],
  toes: [
    [-0.11, 0.03, 0.2],
    [0.11, 0.03, 0.22],
  ],
};

export const solaceInTheWind: Monument = {
  id: "solaceInTheWind",
  name: "Solace in the Wind",
  site: [1749280.2, 5427586.62, 3.148],
  create() {
    const b = new ModelBuilder();
    const cast = new ModelBuilder();
    const kerb = new Spot(b, { facing: 354 });
    kerb.use(KERB).block([-0.7, -0.5, -0.2], [0.7, 0.17, 0.26]);
    kerb.use(PLATE).block([-0.27, 0.17, -0.18], [0.27, 0.21, 0.25]);

    const s = new Spot(cast, { at: [0, 0.21, 0], facing: 354 });
    s.use(IRON);
    person(s, LEANING, { heavy: 1.12 });

    return finished(b, cast);
  },
};
