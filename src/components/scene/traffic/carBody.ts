import { Coachwork, PAINT, STEEL, TRIM, type Point } from "./coachwork";
import type { Vehicle } from "./vehicles";

import { fascia } from "./fascia";
import { cabin } from "./cabin";
import { profiles, type Profile } from "./carProfiles";

export function carBody(b: Coachwork, v: Vehicle) {
  const profile: Profile = profiles[v.name];
  const { length, width, radius, axles, name } = v;

  const w = width / 2,
    l = length / 2;

  const { rear, cowl, nose, sill, roof } = profile;

  const pickup = name === "Hilux",
    suv = name === "RAV4",
    hiace = name === "Hiace";

  const start = roof[0][0],
    end = roof.at(-1)![0];

  const belt = (z: number) =>
    rear + (cowl - rear) * Math.max(0, Math.min(1, (z + l) / (end + l)));

  const hybrid = name === "Prius";
  const ev = name === "Model 3";
  const swift = name === "Swift";
  const fastback = hybrid || ev;
  const shaped = suv || fastback || pickup || swift;

  const top = (z: number) => {
    const t = Math.max(0, (z - end) / (l - end));

    const lip =
      fastback && z < start
        ? (ev ? 0.019 : 0.046) * Math.sin((Math.PI * (z + l)) / (start + l))
        : 0;

    return belt(z) + lip - (cowl - nose) * (0.51 * t + 0.49 * t ** 3.5);
  };

  const taper = (z: number) => {
    // Keep the rear wing full width over the Swift's short overhang.
    const run = swift && z < 0 ? 0.242 : 0.37;

    return Math.max(0, (Math.abs(z) - l + run) / run) ** 2;
  };

  // Pull the doors in between the two haunches, then taper each end.
  const side = (z: number) => {
    if (!shaped) return w - (hiace ? 0.095 : 0.174) * taper(z);
    const endCurve = Math.max(0, (Math.abs(z) - l + 0.94) / 0.94);
    const waist = Math.max(0, 1 - (z / 1.3) ** 2);

    if (pickup) return w - 0.098 * taper(z) - 0.014 * waist;

    if (swift)
      return (
        w -
        (z > 0 ? 0.188 : 0.116) * taper(z) -
        0.04 * endCurve ** 2 -
        0.028 * waist
      );

    // Turn the last few centimetres of each wing into the bumper.
    const corner = ev
      ? (z > 0 ? 0.238 : 0.134) * taper(z) ** 1.55
      : 0.13 * taper(z);

    return (
      w - corner - 0.06 * endCurve ** 2 - (fastback ? 0.035 : 0.022) * waist
    );
  };

  const arch =
    radius + (swift ? 0.083 : suv || pickup ? 0.067 : hiace ? 0.054 : 0.034);

  // Flat crown, angled shoulders and a short return to the sill.
  function archHeight(t: number) {
    if (!suv && !pickup) return Math.sqrt(Math.max(0, 1 - t * t));

    return Math.max(
      0,
      Math.min(
        1 - 0.055 * t * t,
        1.79 - 1.23 * t,
        0.076 + (1 - t) * 2.86,
        Math.sqrt(Math.max(0, 1 - t) * 3.9)
      )
    );
  }

  function cladding(z: number) {
    if (hiace && z < -2.12) return 0.192;

    if (!suv) return 0.112;

    if (z < -1.75) return Math.min(0.278, 0.104 + (-z - 1.75) * 0.64);

    return (
      0.098 +
      0.083 * Math.max(0, Math.min(1, (z + 0.86) / 0.44, (1.04 - z) / 0.37))
    );
  }

  const sections = new Set<number>();

  for (const z of [
    -l,
    -l + 0.088,
    // The Swift's rear arch already provides a section here.
    swift ? axles[0] - arch : -l + 0.248,
    start,
    end,
    l - 0.31,
    l - 0.145,
    l,
  ])
    sections.add(z);

  if (pickup) sections.add(-1.055);
  const steps = b.detail ? (fastback || pickup || swift ? 12 : 14) : 4;

  for (const axle of axles) {
    for (let j = 0; j <= steps; j++) {
      const a = (Math.PI * j) / steps;
      sections.add(axle - arch * Math.cos(a));
    }

    for (const s of [-1, 1]) sections.add(axle + s * (arch + 0.045));
  }

  // Carve both wheel wells into the rocker panels. The centre tunnel
  // remains full length with a dark return on the inside of each arch.
  if (b.detail) {
    const offsets = ev
      ? [0.046, 0.097, 0.218, 0.422]
      : [0.046, 0.156, 0.344, 0.422, 0.52];

    for (const z of offsets) {
      sections.add(l - z);
      sections.add(z - l);
    }
  }

  if (b.detail && shaped)
    for (const z of [-0.62, -0.2, 0.43, 0.74]) sections.add(z);
  const stations = [...sections].sort((a, c) => a - c);

  const ring = (z: number): Point[] => {
    const d = Math.min(...axles.map((a) => Math.abs(a - z)));

    const opening = d <= arch + 1e-6;

    const dz = Math.max(0, Math.abs(z) - l + 0.53) / 0.53;

    const kick =
      dz ** 1.9 *
      (z < 0
        ? hiace
          ? 0.056
          : pickup
            ? 0.101
            : swift
              ? 0.079
              : 0.147
        : 0.039);

    const floor = sill + kick;

    const y = opening ? radius + arch * archHeight(d / arch) : floor;

    const x = side(z),
      h = top(z);

    const ridge = Math.max(y + 0.015, h - (suv ? 0.068 : 0.079));

    const edge = Math.max(
      y + 0.012,
      Math.min(floor + cladding(z), ridge - 0.005)
    );

    const x0 = x - (opening ? 0.004 : suv ? 0.095 : 0.058);

    const toe =
      z - Math.sign(z) * taper(z) * (ev ? 0.034 : z > 0 ? 0.084 : 0.119);

    const overhang =
      z < 0 && !hiace && !pickup
        ? taper(z) * (ev ? 0.053 : swift ? 0.085 : suv ? 0.111 : 0.141)
        : 0;

    const tip =
      z > 0 ? -taper(z) * (ev ? 0.065 : hybrid ? 0.098 : 0.054) : overhang;

    const shoulder = z + tip * 0.46;

    if (!b.detail)
      return [
        [-x0, y, toe],
        [x0, y, toe],
        [x, ridge, shoulder],
        [x - 0.073, h, z + tip],
        [-x + 0.073, h, z + tip],
        [-x, ridge, shoulder],
      ];
    const crown = pickup && z <= start ? rear : h;
    const lip = pickup && z <= start ? 0.769 : x - 0.079;

    // Raise the pressed shoulders over the wheel and narrow the hood
    // toward the nose. The fastbacks have a lower, rounder leading edge.
    const hood = Math.min(1, Math.max(0, (z - end) / (l - end)));

    const fold =
      hood > 0
        ? (hiace
            ? 0.012
            : pickup
              ? 0.058
              : suv
                ? 0.044
                : hybrid
                  ? 0.032
                  : 0.042) * Math.sin(Math.PI * hood)
        : 0;

    const crease = lip * (1 - hood * (ev ? 0.19 : shaped ? 0.273 : 0.207));
    const waist = Math.min(ridge - 0.001, Math.max(edge + 0.001, h - 0.201));
    const lowerX = x - (hiace ? 0.004 : 0.021);
    const contour = suv ? 0.036 : pickup ? 0.023 : 0.012;
    const bevel = ev || swift ? 0.014 - 0.011 * taper(z) : 0.014;

    return [
      [-w + 0.32, floor, toe],
      [w - 0.32, floor, toe],
      [w - 0.32, y, toe],
      [x0, y, toe],
      [lowerX, edge, z],
      [x, waist, z],
      [x - contour, ridge, shoulder],
      [x - 0.054, h - bevel, z + tip],
      [crease, crown + fold, z + tip],
      [crease * 0.86, crown, z + tip],
      [-crease * 0.86, crown, z + tip],
      [-crease, crown + fold, z + tip],
      [-x + 0.054, h - bevel, z + tip],
      [-x + contour, ridge, shoulder],
      [-x, waist, z],
      [-lowerX, edge, z],
      [-x0, y, toe],
      [-w + 0.32, y, toe],
    ];
  };

  const rings = stations.map(ring);

  // Use the same pressed section for the sheet metal and its door seams.
  const inset = (z: number, t: number) => {
    const strength = Math.max(
      0,
      Math.min(1, (z + 0.875) / 0.57, (0.953 - z) / 0.34)
    );

    return (
      strength *
      Math.min(t / 0.27, (1 - t) / 0.73) *
      (suv ? 0.033 : ev || swift ? 0.031 : hybrid ? 0.024 : 0.016)
    );
  };

  const sculpt = b.detail && shaped;

  const panels = !sculpt
    ? rings
    : rings.map((r) => {
        const [x, h, z] = r[4],
          [outer, top] = r[5];

        const t = 0.27;
        const cut = x + (outer - x) * t - inset(z, t);
        const y = h + (top - h) * t;

        const a: Point = [cut, y, z],
          c: Point = [-cut, y, z];

        return [...r.slice(0, 5), a, ...r.slice(5, 15), c, ...r.slice(15)];
      });

  for (let i = 1; i < rings.length; i++) {
    const bed = pickup && stations[i] <= start;
    const bumper = hiace && stations[i - 1] > l - 0.46;

    const lower = hiace
      ? bumper || stations[i] < -2.12
        ? TRIM
        : -0.83
      : suv
        ? TRIM
        : -0.68;

    if (!b.detail) {
      b.skin(rings[i - 1], rings[i], [
        TRIM,
        PAINT,
        PAINT,
        bed ? TRIM : PAINT,
        PAINT,
        PAINT,
      ]);
      continue;
    }

    const deck = bed ? TRIM : PAINT;
    const door = sculpt ? [-0.65, -0.92] : [bumper ? TRIM : -0.88];
    b.skin(panels[i - 1], panels[i], [
      TRIM,
      TRIM,
      TRIM,
      lower,
      ...door,
      PAINT,
      PAINT,
      deck,
      deck,
      deck,
      deck,
      deck,
      PAINT,
      PAINT,
      ...door.toReversed(),
      lower,
      TRIM,
      TRIM,
    ]);
  }

  // Cap across matching left/right pairs so the rounded bumper stays
  // separate from the upright panel carrying the lamps and grille.
  for (const end of [rings[0], rings.at(-1)!]) {
    if (!b.detail) {
      b.cap(end, PAINT, end === rings[0]);
      continue;
    }

    if (ev || swift) {
      // Share the edge normals where the bumper wraps into the wings.
      const right = end.slice(3, 9);
      const left = end.slice(11, 17).reverse();

      if (end === rings[0]) b.skin(left, right, PAINT, false);
      else b.skin(right, left, PAINT, false);
      continue;
    }

    for (let k = 3; k < 8; k++) {
      b.quad(
        k === 3 || (hiace && k === 4 && end === rings.at(-1)) ? TRIM : PAINT,
        end[k],
        end[k + 1],
        end[18 - k],
        end[19 - k],
        end === rings[0]
      );
    }
  }

  if (pickup) {
    // Covered bed and the stepped rear bumper, with a central plate recess.
    b.box(
      TRIM,
      0,
      rear + 0.009,
      (start - l) / 2,
      1.592,
      0.036,
      l + start - 0.051
    );
    b.box(TRIM, 0, 0.455, -l + 0.073, 1.685, 0.192, 0.218);

    if (b.detail) {
      b.box(0.09, 0, 0.4, -l - 0.046, 0.823, 0.026, 0.069);

      for (const s of [-1, 1]) {
        b.box(0.064, s * 0.633, 0.485, -l - 0.019, 0.421, 0.165, 0.104);
        b.box(0.106, s * (w - 0.002), 0.98, -1.032, 0.01, 0.64, 0.013);
        b.box(TRIM, s * 0.815, 1.308, -1.222, 0.09, 0.074, 0.374);
      }
    }
  }

  cabin(b, profile, belt, side);
  fascia(b, v, profile, ring, stations);

  if (!b.detail) return;

  for (const s of [-1, 1]) {
    // The flare follows the cutout including the short straight ends.
    for (const axle of axles) {
      const indices = stations.flatMap((z, i) =>
        Math.abs(z - axle) <= arch + 0.046 ? [i] : []
      );

      const flare = (i: number, offset: number): Point => {
        const [, y, z] = rings[i][3];
        const a = Math.atan2(Math.max(0, y - radius), z - axle);

        return [
          s *
            (ev || swift
              ? rings[i][3][0] + 0.008 - offset * 0.09
              : side(z) + 0.012 + offset * 0.19),
          y + Math.sin(a) * offset,
          z + Math.cos(a) * offset,
        ];
      };

      for (let j = 1; j < indices.length; j++) {
        const a = indices[j - 1],
          c = indices[j];

        const t = pickup
          ? 0.105
          : suv
            ? 0.069
            : fastback || swift
              ? 0.031
              : 0.042;

        b.quad(
          pickup ? 0.061 : suv || hybrid ? TRIM : -0.85,
          flare(a, 0),
          flare(a, t),
          flare(c, t),
          flare(c, 0),
          s < 0
        );
        b.quad(
          0.018,
          flare(a, 0),
          flare(c, 0),
          [s * (w - 0.11), rings[c][3][1], stations[c]],
          [s * (w - 0.11), rings[a][3][1], stations[a]],
          s < 0
        );
      }
    }

    if (ev) {
      // Follow the inside of the bonnet fold, rounding the two corners
      // into a continuous shut line across the leading edge.
      const seam: Point[] = rings
        .filter((_, i) => stations[i] >= end && stations[i] <= l - 0.097)
        .map((r) => {
          const [x, y, z] = r[9];
          const slope = (r[8][1] - y) / (r[8][0] - x);

          return [s * (x + 0.038), y + 0.038 * slope + 0.005, z];
        });

      const tip = rings.at(-1)![8];
      seam.push(
        [s * 0.436, nose + 0.021, tip[2] - 0.025],
        [s * 0.369, nose + 0.011, tip[2] - 0.01],
        [0, nose + 0.003, tip[2]]
      );

      const edge = ([x, y, z]: Point): Point => [
        x + (x ? s * 0.005 : 0),
        y - 0.002,
        z + 0.005,
      ];

      for (let i = 1; i < seam.length; i++) {
        const a = seam[i - 1],
          c = seam[i];

        b.quad(-0.36, a, c, edge(c), edge(a), s < 0);
      }
    }

    const [rearDoor, pillar, frontDoor] = profile.doors;
    const floor = sill + (suv ? 0.182 : swift ? 0.098 : 0.135);
    const trim = ev ? -0.49 : -0.285;

    // Use the same shoulder, waist and sill sections as the shell.
    // The rear seam turns in front of the wheel, then rounds into the sill.
    const seams = [rearDoor, pillar, frontDoor];

    for (const [j, z] of seams.entries()) {
      const heel = Math.min(
        axles[1] - arch - 0.088,
        Math.max(axles[0] + arch + 0.088, z + (j === 1 ? -0.025 : 0))
      );

      const bend = j === 0 ? 0.091 : j === 2 ? -0.079 : 0;

      const path = (dz: number): Point[] => {
        const at = (t: number, k: number): Point => {
          const q = z + (heel - z) * t + dz;
          const [x, y] = ring(q)[k];

          return [s * (x + 0.005), y, q];
        };

        const first = at(0, 7);
        const endsOnArch = hiace && j === 2;
        const mid = at(endsOnArch ? 0.055 : j === 1 ? 0.25 : 0.205, 5);

        const lower = (q: number, y: number): Point => {
          const row = ring(q);

          const a = row[4],
            c = row[5];

          const t = Math.max(0, Math.min(1, (y - a[1]) / (c[1] - a[1])));

          return [
            s *
              (a[0] +
                (c[0] - a[0]) * t +
                (sculpt ? 0.009 - inset(q, t) : 0.006)),
            y,
            q,
          ];
        };

        const toe = (t: number, y: number) =>
          lower(heel + dz + bend * t, floor + y);

        const line: Point[] = [
          [s * (side(z) - 0.067), belt(z) + 0.009, z + dz],
          first,
          at(0.018, 6),
          mid,
        ];

        // The Hiace's short nose leaves the front door ending on the arch.
        if (endsOnArch) {
          const q = z - 0.066 + dz;
          line.push(lower(q, ring(q)[4][1]));

          return line;
        }

        const knee = Math.min(
          mid[1] - 0.025,
          Math.max(radius + 0.179, floor + 0.196)
        );

        line.push(
          lower(z + (heel - z) * 0.824 + dz, knee + 0.067),
          lower(heel + dz, knee),
          toe(0, 0.092),
          toe(0.12, 0.047),
          toe(0.45, 0.014),
          toe(1, 0)
        );

        return line;
      };

      const gap = ev || swift ? 0.003 : 0.005;

      const a = path(-gap),
        c = path(gap);

      for (let k = 1; k < a.length; k++)
        b.quad(trim, a[k - 1], c[k - 1], c[k], a[k], s < 0);
    }

    const from = axles[0] + arch + 0.055,
      to = axles[1] - arch - 0.055;

    if (!suv && !ev && !swift)
      b.box(
        pickup ? TRIM : -0.35,
        s * (w - 0.013),
        floor,
        (from + to) / 2,
        pickup ? 0.195 : 0.025,
        pickup ? 0.085 : 0.014,
        to - from
      );

    for (const z of [
      pillar + 0.183,
      hiace ? pillar - 0.221 : rearDoor + 0.184,
    ]) {
      if (hybrid && z < pillar) continue;

      if (hiace && z < pillar) {
        b.box(
          TRIM,
          s * (w + 0.002),
          1.225,
          pillar - 0.168,
          0.023,
          0.146,
          0.065
        );
        continue;
      }

      if (ev) {
        // Flush door release with the short kick up at the trailing end.
        const handle = (dz: number, y: number): Point => [
          s * (side(z + dz) + 0.001),
          belt(z + dz) - 0.13 + y,
          z + dz,
        ];

        b.quad(
          TRIM,
          handle(-0.086, 0),
          handle(-0.079, 0.036),
          handle(-0.042, 0.036),
          handle(-0.036, 0),
          s < 0
        );
        b.quad(
          TRIM,
          handle(-0.036, 0),
          handle(-0.052, 0.022),
          handle(0.084, 0.022),
          handle(0.084, 0),
          s < 0
        );
        continue;
      }

      const mount = side(z) - (suv ? 0.018 : 0.006);
      b.box(-0.35, s * mount, belt(z) - 0.139, z, 0.022, 0.037, 0.166);
      b.box(
        pickup || hiace ? TRIM : swift ? -0.83 : 0.46,
        s * (mount + 0.01),
        belt(z) - 0.134,
        z,
        0.024,
        0.024,
        0.145
      );
    }

    if (hiace) {
      // Recessed runner behind the sliding door and pressed lower sill.
      b.box(-0.58, s * (w - 0.002), 1.164, -1.704, 0.015, 0.076, 1.286);
      b.box(0.145, s * (w + 0.007), 1.178, -1.704, 0.008, 0.016, 1.242);
      b.box(-0.8, s * (w - 0.019), 0.412, 0.056, 0.018, 0.059, 2.122);

      for (const z of [rearDoor, pillar]) {
        const edge = (y: number, dz: number): Point => [
          s * (w - 0.082 - profile.rake * (y - belt(z) + 0.012)),
          y,
          z + dz,
        ];

        b.quad(
          trim,
          edge(belt(z), -0.005),
          edge(v.height - 0.107, -0.005),
          edge(v.height - 0.107, 0.005),
          edge(belt(z), 0.005),
          s < 0
        );
      }

      for (let i = 1; i < 4; i++)
        b.box(
          -0.82,
          s * i * 0.195,
          v.height - 0.002,
          -0.784,
          0.076,
          0.021,
          3.262
        );
    }

    if (suv) {
      const rail = (z: number, h: number): Point[] => [
        [s * 0.563 - 0.03, h - 0.038, z],
        [s * 0.563 + 0.03, h - 0.038, z],
        [s * 0.563 + 0.025, h, z],
        [s * 0.563 - 0.025, h, z],
      ];

      const rails = [
        rail(-1.645, 1.642),
        rail(-1.385, 1.673),
        rail(-0.639, 1.682),
        rail(0.11, 1.662),
        rail(0.343, 1.594),
      ];

      for (let i = 1; i < rails.length; i++)
        b.skin(rails[i - 1], rails[i], [TRIM, TRIM, 0.186, TRIM]);

      for (const z of [-1.48, 0.231])
        b.box(TRIM, s * 0.563, 1.61, z, 0.079, 0.105, 0.152);
    }

    if (hiace) {
      b.box(TRIM, s * 0.993, 1.341, 1.765, 0.302, 0.044, 0.086);
      b.box(TRIM, s * 1.083, 1.431, 1.768, 0.215, 0.243, 0.105);
      b.box(STEEL, s * 1.083, 1.431, 1.712, 0.179, 0.206, 0.012);
      continue;
    }

    const mirror = frontDoor - 0.115;
    const h = belt(mirror) + (suv ? 0.092 : 0.105);

    if (ev) {
      // Side camera just ahead of the door.
      const vent = (z: number, y: number): Point => [s * side(z), y, z];
      b.quad(
        TRIM,
        vent(1.096, 0.754),
        vent(1.002, 0.816),
        vent(1.142, 0.812),
        vent(1.12, 0.754),
        s < 0
      );
    }

    if (ev || swift) {
      const shell = (z: number, scale: number): Point[] => {
        const points: Point[] = [
          [-0.12, -0.037],
          [0.106, -0.017],
          [0.118, 0.018],
          [0.087, 0.083],
          [0.046, 0.096],
          [-0.062, 0.093],
          [-0.099, 0.065],
        ].map(([x, y]): Point => [
          s * (w + 0.044 + x * scale),
          h + y * scale,
          mirror + z,
        ]);

        return s > 0 ? points : points.reverse();
      };

      b.box(TRIM, s * (w - 0.007), h - 0.04, mirror, 0.279, 0.026, 0.084);
      const glass = shell(-0.058, 1);
      const cap = shell(0.079, 0.68);
      b.skin(glass, cap, PAINT);
      b.cap(cap, PAINT);
      b.cap(glass, STEEL, true);
      continue;
    }

    b.box(TRIM, s * (w - 0.024), h - 0.026, mirror, 0.29, 0.049, 0.086);
    const mirrorX = s * (w + (shaped ? 0.086 : 0.107));
    const depth = shaped ? 0.072 : 0.079;

    const housing = (z: number, r: number) =>
      b.ring(mirrorX, h + 0.029, mirror + z, r, 10, (r * depth) / 0.129);

    b.solid(housing(-0.048, 0.123), housing(0.029, 0.126), TRIM);
    b.solid(
      housing(0.029, 0.126),
      housing(0.091, 0.064),
      shaped ? 0.061 : PAINT
    );
    b.cap(housing(-0.05, 0.104), 0.37, true);
  }

  if (swift) {
    // The spoiler overhangs the upright rear glass. The wiper rests
    // against the bow of the screen, just above the waist.
    const lip = (z: number, y: number, x: number): Point[] => [
      [-x, y, z],
      [x, y, z],
      [x - 0.036, y + 0.039, z],
      [-x + 0.036, y + 0.039, z],
    ];

    b.solid(lip(-1.47, 1.381, 0.57), lip(-1.195, 1.427, 0.608), PAINT);
    b.box(0.18, 0, 1.392, -1.473, 0.309, 0.014, 0.012);
    b.box(TRIM, -0.14, 1.126, -1.656, 0.409, 0.023, 0.026);
    const aerial = (z: number, y: number, r: number) => b.ring(0, y, z, r, 5);
    b.solid(aerial(-1.226, 1.732, 0.005), aerial(-1.052, 1.469, 0.012), TRIM);
    b.box(TRIM, 0, 1.481, -1.052, 0.046, 0.024, 0.078);
  }

  if (suv) {
    const x = 0.661;
    const z = -1.746;
    const y = 1.592;

    const lip = (z: number, y: number, h: number): Point[] => [
      [-x, y, z],
      [x, y, z],
      [x - 0.063, y + h, z],
      [-x + 0.063, y + h, z],
    ];

    b.solid(
      lip(z - 0.287, y - 0.036, 0.029),
      lip(z + 0.065, y - 0.034, 0.061),
      -0.94
    );
  }
}
