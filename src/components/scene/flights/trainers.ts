import { airfoil, cabin, tail, wheel } from "./aircraftParts";
import type { AirframeBuilder } from "./aircraftModels";
import type { Vec } from "../models/builder";
import { fleet, trainerFamily } from "./fleet";

type Station = [number, number, number, number];

// Side and plan stations from the PA-38 and 172N three-views. The cowl
// centre is the thrust line. The roof flattens out under the Cessna wing.
const tomahawk: Station[] = [
  [46, 31, 0, 29],
  [63, 50, -1, 38],
  [100, 58, -2, 44],
  [177, 70, -4, 52],
  [210, 77, 3, 60],
  [262, 82, 14, 74],
  [309, 83, 17, 78],
  [356, 81, 15, 77],
  [401, 75, 10, 70],
  [486, 62, 0, 53],
  [608, 48, 3, 44],
  [790, 29, 11, 31],
  [931, 16, 19, 20],
  [967, 6, 23, 9],
];

const cessna: Station[] = [
  [35, 38, 0, 31],
  [51, 54, -1, 40],
  [96, 59, 0, 45],
  [164, 62, 3, 46],
  [201, 65, 14, 59],
  [245, 67, 22, 69],
  [297, 68, 21, 72],
  [382, 68, 20, 72],
  [427, 64, 16, 66],
  [497, 58, 7, 53],
  [582, 48, 7, 44],
  [741, 31, 15, 30],
  [890, 16, 25, 18],
  [969, 6, 28, 10],
];

// PA-28-181. The top of the cowl runs into the broad sloping windshield,
// with a shallow rear deck and a separate swept dorsal fillet.
const archer: Station[] = [
  [47, 39, 0, 32],
  [56, 56, -2, 43],
  [89, 62, -4, 49],
  [155, 67, -7, 54],
  [202, 70, -7, 57],
  [227, 72, -2, 64],
  [279, 76, 9, 76],
  [323, 77, 11, 80],
  [398, 76, 10, 79],
  [447, 74, 8, 75],
  [504, 68, 5, 67],
  [556, 58, 2, 56],
  [640, 46, 4, 46],
  [767, 31, 11, 31],
  [897, 18, 19, 19],
  [962, 5, 22, 8],
];

function surfaces(b: AirframeBuilder, high: boolean, wac: boolean) {
  const d = fleet[b.id],
    tip = (d.span * 500) / d.length;

  if (high) {
    airfoil(
      b,
      [
        [0, 83, 193, 369, 24],
        [335, 93, 193, 369, 23],
        [tip - 24, 103, 228, 366, 15],
        [tip - 10, 103, 230, 364, 14],
        [tip - 3, 103, 234, 360, 12],
        [tip, 103, 242, 352, 7],
      ],
      361,
      "high"
    );
    airfoil(
      b,
      [
        [0, 24, 833, 999, 13],
        [181, 24, 855, 999, 10],
        [201, 24, 858, 996, 9],
        [208, 24, 860, 987, 8],
        [211, 24, 864, 974, 6],
      ],
      46
    );

    // The tailwheel Skywagon has an upright fin.
    if (b.id === "C185")
      tail(b, [
        [24, 679, 1000, 10],
        [55, 819, 997, 10],
        [82, 845, 993, 9],
        [173, 860, 981, 7],
        [185, 876, 970, 5],
      ]);
    else
      tail(b, [
        [24, 674, 1000, 9],
        [44, 743, 998, 10],
        [58, 801, 996, 10],
        [76, 820, 994, 9],
        [178, 902, 982, 6],
        [185, 911, 978, 5],
      ]);
  } else if (wac) {
    airfoil(
      b,
      [
        [0, -55, 229, 425, 29],
        [tip - 36, 2, 233, 425, 23],
        [tip - 13, 4, 235, 424, 22],
        [tip - 4, 5, 242, 420, 20],
        [tip, 5, 253, 409, 13],
      ],
      365,
      "tomahawk"
    );
    tail(b, [
      [2, 775, 938, 9],
      [42, 759, 950, 11],
      [77, 812, 961, 10],
      [194, 901, 996, 7],
      [211, 911, 1000, 6],
    ]);
    airfoil(
      b,
      [
        [0, 207, 883, 998, 14],
        [224, 207, 891, 998, 10],
        [239, 207, 895, 995, 8],
        [244, 207, 900, 988, 6],
      ],
      40
    );
  } else {
    const straight = b.id === "PA32";

    const front = straight ? 285 : 342,
      back = straight ? 503 : 490;

    airfoil(
      b,
      [
        [0, -57, 285, 503, 37],
        [tip * 0.5, -29, 285, 503, 34],
        [tip - 32, 0, front - 4, back, 24],
        [tip - 13, 2, front, back - 1, 22],
        [tip - 4, 3, front + 4, back - 5, 20],
        [tip, 3, front + 12, back - 15, 14],
      ],
      tip * 0.57,
      "low"
    );
    airfoil(
      b,
      [
        [0, 16, 868, 1000, 15],
        [234, 16, 868, 1000, 12],
        [249, 16, 869, 997, 11],
        [254, 16, 877, 993, 7],
      ],
      87
    );
    tail(b, [
      [18, 644, 978, 11],
      [40, 704, 978, 12],
      [57, 767, 980, 11],
      [79, 797, 982, 10],
      [132, 855, 986, 8],
      [141, 868, 982, 6],
    ]);
  }
}

export function trainer(b: AirframeBuilder, down: boolean) {
  const wac = b.id === "tomahawk",
    high = b.id === "skyhawk" || trainerFamily(b.id) === "cessna";

  const hub = high ? 32 : wac ? 41 : 43;
  cabin(
    b,
    high ? cessna : wac ? tomahawk : archer,
    high ? 0.63 : wac ? 0.83 : 0.74
  );
  b.sides = b.close ? 24 : b.medium ? 12 : b.far ? 5 : 8;
  b.use(0xededed).shell([
    [0, 1, 0],
    [3, 7, 0],
    [9, 12, 0],
    [hub - 8, 18, 0],
    [hub + 4, 19, 0],
  ]);
  surfaces(b, high, wac);

  if (b.far) return;
  const fixed = !fleet[b.id].retracts;
  const tailwheel = b.id === "C185";
  const fair = fixed && !wac && !tailwheel;
  const track = high ? 133 : wac ? 157 : 205;
  const main = tailwheel ? 203 : high ? 319 : wac ? 310 : 383;

  for (const s of [-1, 1]) {
    b.sides = b.close ? 12 : b.medium ? 8 : 5;

    if (high && b.id !== "C177") {
      // Lift strut with a flattened streamlined section.
      b.use(0xe4e4e4).loft(
        [
          [54, -32, 259],
          [75, -22, 257],
          [330, 89, 235],
          [344, 95, 234],
        ].map(([x, y, z]) =>
          Array.from({ length: b.medium ? 10 : 4 }, (_, i): Vec => {
            const a = (i * Math.PI * 2) / (b.medium ? 10 : 4);

            return [s * x, y + 3.7 * Math.sin(a), z + 10 * Math.cos(a)];
          })
        )
      );
    }

    if (fixed || down)
      wheel(
        b,
        s * track,
        main,
        high ? 24 : 29,
        fair,
        high ? [s * 51, -28, main - 26] : [s * track, -44, main - 4]
      );

    if (!b.medium) continue;
    // Recessed dark intakes inside the lip of the cowl.
    b.sides = b.close ? 18 : 8;
    const x = s * (high ? 32 : 36);
    b.use(0xbcbcbc).shell(
      [
        [hub + 4, 13, 8, 8],
        [hub + 10, 19, 8, 11],
        [hub + 21, 16, 8, 10],
      ],
      x
    );
    b.use(0x282828).shell(
      [
        [hub + 3, 12, 8, 6],
        [hub + 8, 16, 8, 8],
        [hub + 14, 16, 8, 8],
      ],
      x
    );

    if (!b.close) continue;
    b.sides = 8;
    b.use(0x696969).cylinder([s * 39, -24, 117], [s * 44, -62, 127], 4);

    if (high || s === 1) {
      const step = high ? 354 : wac ? 436 : 520;
      b.use(0xbbbbbb).cylinder(
        [s * 48, -24, step],
        [s * 87, -65, step + 20],
        2.8
      );
      b.cylinder([s * 87, -65, step + 20], [s * 87, -65, step + 48], 3.4);
    }

    if (high) {
      b.use(0x999999).cylinder([s * 325, 86, 227], [s * 325, 70, 227], 1.6);
    }
  }

  if (tailwheel) wheel(b, 0, 923, 12, false, [0, 15, 882], -23);
  else if (fixed || down)
    wheel(b, 0, high ? 103 : 128, 21, fair, [0, -31, high ? 98 : 118]);

  if (!b.close) return;
  b.sides = 8;

  const z = high ? 353 : wac ? 568 : 406,
    y = high ? 88 : wac ? 44 : 84;

  b.use(0x555555).cylinder([0, y, z], [0, y + 54, z + 29], 1.65);
  const top = high ? 185 : wac ? 211 : 141;
  b.use(0x888888).cylinder([0, top - 2, 946], [0, top + 7, 946], 4);
}
