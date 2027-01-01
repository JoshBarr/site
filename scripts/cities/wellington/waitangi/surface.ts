import { bays } from "./parking";
import { paintGrass } from "../../../../src/components/scene/vegetation/wetlandGrass";
import type { PlantSite } from "../../../../src/components/scene/vegetation/planting";
import { type Bounds, drape } from "../drape";
import {
  beds,
  field,
  fingers,
  promenade,
  type Ground,
  type Point,
} from "./plan";

/** Waitangi Park's sheet. */
export const PARK: Bounds = { west: 260, east: 576, north: 512, south: 748 };

export const parkSurface = (ground: Ground, painted?: Uint8ClampedArray) =>
  drape(ground, PARK, painted);

export function paint(
  ctx: import("@napi-rs/canvas").SKRSContext2D,
  sites: readonly PlantSite[]
) {
  const line = (
    path: Point[],
    tone: string | ReturnType<typeof ctx.createLinearGradient>,
    width = 0
  ) => {
    ctx.beginPath();

    for (const [x, z] of path) ctx.lineTo(x, z);

    if (width) {
      ctx.lineWidth = width;
      ctx.strokeStyle = tone;
      ctx.stroke();
    } else {
      ctx.closePath();
      ctx.fillStyle = tone;
      ctx.fill();
    }
  };

  ctx.lineJoin = "round";

  const paving = "#888888",
    sand = "#acacac",
    stone = "#797979",
    wood = "#969696";

  // Harbour promenade, waka beach, the gravel bed and the west walk.
  line(
    [
      [330, 512],
      [343, 512],
      [355, 644],
      [352, 669],
      [339, 664],
    ],
    stone
  );
  // Feather the shingle into the water rather than shading the sea floor.
  const shingle = ctx.createLinearGradient(351, 537, 351, 551);
  shingle.addColorStop(0, "#78787800");
  shingle.addColorStop(1, "#949494");
  line(
    [
      [346, 540],
      [355, 538],
      [361, 542],
      [367, 549],
      [370, 580],
      [350, 578],
    ],
    shingle
  );
  line(
    [
      [349, 557],
      [368, 555],
      [369, 574],
      [358, 571],
    ],
    "#898989"
  );
  line(
    [
      [382, 544],
      [435, 539],
      [529, 552],
      [525, 563],
      [428, 550],
      [389, 557],
      [400, 663],
      [391, 660],
    ],
    stone
  );
  line(
    [
      [386, 554],
      [432, 548],
      [407, 600],
      [394, 630],
    ],
    paving
  );
  line(
    [
      [386, 556],
      [423, 551],
      [408, 587],
      [391, 583],
    ],
    sand
  );
  line(
    [
      [391, 594],
      [406, 594],
      [397, 617],
    ],
    "#565656"
  );
  line(
    [
      [401, 587],
      [526, 602],
      [525, 615],
      [404, 602],
    ],
    paving
  );
  // Car parks and aisles. The trees on the western divider and the
  // entrance off Cable Street sit outside the painted rows.
  line(
    [
      [268, 637],
      [297, 569],
      [288, 552],
      [318, 533],
      [329, 534],
      [338, 633],
      [326, 660],
    ],
    "#666666"
  );
  line(
    [
      [496, 557],
      [530, 561],
      [525, 600],
      [479, 594],
    ],
    "#656565"
  );
  ctx.strokeStyle = "#cccccc";
  ctx.lineWidth = 0.15;

  for (const { x, z, angle, spacing } of bays) {
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(angle);
    ctx.strokeRect(-spacing / 2, -2.75, spacing, 5.5);
    ctx.restore();
  }

  // Long coach stands parallel to the Cable Street entrance.
  ctx.save();
  ctx.translate(298, 599);
  ctx.rotate(0.42);

  for (let i = 0; i < 3; i++) {
    ctx.strokeRect(-1.7, i * 14 - 7, 3.4, 14);
    ctx.strokeRect(1.7, i * 14 - 7, 3.4, 14);
  }

  ctx.restore();

  // Civic-side plaza, path through the rain gardens, play and court edges.
  line(
    [
      [350, 643],
      [397, 659],
      [503, 696],
      [547, 655],
      [567, 675],
      [509, 731],
      [491, 739],
      [350, 678],
    ],
    stone
  );
  line(
    [
      [476, 709],
      [493, 717],
      [504, 715],
      [521, 703],
      [526, 714],
      [505, 733],
      [484, 728],
    ],
    sand
  );
  line(
    [
      [507, 700],
      [551, 657],
      [559, 666],
      [514, 711],
    ],
    sand
  );
  line(
    [
      [352, 663],
      [393, 681],
      [398, 692],
      [353, 675],
    ],
    paving
  );
  line(
    [
      [381, 682],
      [398, 668],
      [403, 676],
      [391, 689],
    ],
    paving
  );

  // The field stays open, with faint alternating mowing runs.
  line(field, "#606060");
  ctx.save();
  ctx.clip();

  for (let i = 0; i < 13; i++)
    line(
      [
        [385 + 12 * i, 593],
        [373 + 12 * i, 700],
      ],
      "#646464",
      6
    );
  ctx.restore();
  line([...field, field[0]], "#545454", 0.4);
  line(promenade, sand, 6.4);

  for (const bed of beds) {
    line(bed, "#484848");

    line([...bed, bed[0]], "#696969", 0.42);
  }

  paintGrass(ctx, sites);

  line(
    [
      [478, 710],
      [494, 717],
      [501, 717],
      [509, 712],
      [519, 704],
    ],
    sand,
    2.4
  );
  line(
    [
      [480, 718],
      [491, 724],
      [500, 725],
      [510, 721],
      [521, 711],
    ],
    wood,
    1.65
  );

  for (const path of fingers) line(path, wood, 2.3);
  line(
    [
      [356, 664],
      [393, 681],
    ],
    wood,
    3.8
  );
  line(
    [
      [352, 564],
      [355, 571],
      [367, 576],
      [371, 578],
    ],
    "#686868",
    1.5
  );

  for (let i = 0; i < 17; i++)
    line(
      [
        [351.8 + i * 0.12, 562 + i * 0.84],
        [353.5 + i * 0.12, 562 + i * 0.84],
      ],
      sand,
      0.43
    );

  // Local coordinates along the edge of the street courts.
  ctx.save();
  ctx.translate(404, 696);
  ctx.rotate(0.398);
  ctx.fillStyle = "#5c5c5c";
  ctx.fillRect(-1, -14, 17, 16);
  ctx.strokeStyle = "#ededed";
  ctx.lineWidth = 0.16;
  ctx.strokeRect(0, -13, 15, 14);
  ctx.strokeRect(5, -5, 5, 6);

  for (const [depth, radius] of [
    [-5, 1.8],
    [-0.8, 6.7],
  ]) {
    ctx.beginPath();
    ctx.arc(7.5, depth, radius, Math.PI, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = "#999999";
  ctx.fillRect(17, -15, 40, 16);
  ctx.fillStyle = "#575757";
  ctx.fillRect(17, -8, 40, 1.6);
  ctx.restore();
  ctx.save();
  ctx.translate(433, 701.8);
  ctx.rotate(0.4);
  ctx.fillStyle = "#b7b7b7";
  ctx.beginPath();
  ctx.ellipse(0, 0, 8.2, 4.2, 0, 0, 2 * Math.PI);
  ctx.fill();
  ctx.restore();
  line(
    [
      [519, 695],
      [527, 702],
      [539, 690],
      [531, 683],
    ],
    "#919191"
  );
  line(
    [
      [534, 680],
      [538, 673],
      [549, 667],
      [558, 672],
      [549, 683],
      [541, 689],
    ],
    "#595959"
  );

  for (const [x, z, r] of [
    [540.5, 681, 2.4],
    [543, 678, 2.4],
    [550, 673, 4.2],
  ]) {
    ctx.fillStyle = "#777777";
    ctx.beginPath();
    ctx.arc(x, z, r, 0, Math.PI * 2);
    ctx.fill();
  }
}
