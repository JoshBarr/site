import {
  ALUMINIUM,
  Coachwork,
  GLASS,
  PAINT,
  STEEL,
  TRIM,
  type Point,
} from "./coachwork";
import type { Vehicle } from "./vehicles";

// Rounded corners on the upright cabs. Heights run from chassis to roof,
// with separate stations for the scuttle, windscreen and wind deflector.
type Tier = [
  height: number,
  back: number,
  front: number,
  half: number,
  tone: number,
];

function cab(b: Coachwork, v: Vehicle) {
  const l = v.length / 2,
    mack = v.tractor === "Mack",
    scania = v.tractor === "Scania";

  const tiers: Tier[] = mack
    ? [
        [1.01, 3.74, 1.83, 0.907, PAINT],
        [1.98, 3.74, 1.83, 0.923, PAINT],
        [2.13, 3.71, 1.91, 0.929, GLASS],
        [2.714, 3.622, 2.015, 0.918, TRIM],
        [2.774, 3.61, 2.024, 0.956, PAINT],
        [2.855, 3.594, 2.052, 0.937, PAINT],
        [2.915, 3.52, 2.131, 0.856, PAINT],
      ]
    : scania
      ? [
          [1.104, 2.453, 0.08, 1.163, PAINT],
          [1.44, 2.477, 0.038, 1.212, PAINT],
          [1.94, 2.49, 0.038, 1.219, GLASS],
          [2.745, 2.468, 0.165, 1.19, TRIM],
          [2.843, 2.47, 0.19, 1.199, PAINT],
          [3.378, 2.522, 0.293, 1.154, PAINT],
          [3.657, 2.565, 0.433, 1.112, PAINT],
          [3.826, 2.613, 1.044, 1.082, PAINT],
          [3.9, 2.66, 1.705, 1.047, PAINT],
        ]
      : [
          [1.104, 2.321, 0.067, 1.154, PAINT],
          [1.704, 2.311, 0.055, 1.191, GLASS],
          [2.662, 2.291, 0.192, 1.148, TRIM],
          [2.77, 2.281, 0.216, 1.162, PAINT],
          [2.919, 2.26, 0.274, 1.098, PAINT],
          [3.031, 2.14, 0.434, 1.022, PAINT],
        ];

  const edge = ([y, rear, front, x]: Tier): Point[] => {
    const a = l - rear,
      c = l - front;

    return [
      [-x + 0.117, y, a],
      [-x, y, a + 0.118],
      [-x, y, c - 0.145],
      [-x + 0.146, y, c],
      [x - 0.146, y, c],
      [x, y, c - 0.145],
      [x, y, a + 0.118],
      [x - 0.117, y, a],
    ];
  };

  const rings = tiers.map(edge);
  b.cap(rings[0], TRIM, true);

  for (let i = 1; i < tiers.length; i++) {
    const t = tiers[i - 1][4],
      flank = t === GLASS ? PAINT : t;

    b.skin(rings[i - 1], rings[i], [
      flank,
      flank,
      flank,
      t,
      flank,
      flank,
      flank,
      flank,
    ]);
  }

  b.cap(rings.at(-1)!, PAINT);

  // Distance aft of the nose and height. The lower edge sweeps up to
  // the quarter glass on the cab-over, well ahead of the sleeper.
  const opening = mack
    ? [
        [2.083, 2.142],
        [3.275, 2.142],
        [3.331, 2.203],
        [3.331, 2.63],
        [3.265, 2.698],
        [2.255, 2.698],
        [2.172, 2.63],
      ]
    : scania
      ? [
          [0.234, 1.96],
          [1.399, 2.119],
          [1.573, 2.21],
          [1.754, 2.528],
          [1.689, 2.688],
          [1.61, 2.733],
          [0.423, 2.733],
          [0.346, 2.658],
        ]
      : [
          [0.222, 1.754],
          [1.416, 1.87],
          [1.547, 1.943],
          [1.564, 2.551],
          [1.481, 2.636],
          [0.416, 2.636],
          [0.339, 2.579],
        ];

  for (const s of [-1, 1]) {
    const side = (aft: number, y: number, d = 0.006): Point => {
      const i = tiers.findIndex(([h]) => h >= y);

      const [h, , , x] = tiers[i - 1],
        [top, , , w] = tiers[i];

      return [s * (x + ((w - x) * (y - h)) / (top - h) + d), y, l - aft];
    };

    const pane = opening.map(([z, y]) => side(z, y));
    b.cap(pane, GLASS, s < 0);

    if (!b.detail) continue;

    const line = (
      z: number,
      y: number,
      to: number,
      h: number,
      w: number,
      tone: number
    ) =>
      b.quad(
        tone,
        side(z, y, 0.012),
        side(z + w, y, 0.012),
        side(to + w, h, 0.012),
        side(to, h, 0.012),
        s < 0
      );

    if (scania) line(1.239, 2.094, 1.267, 2.737, 0.074, TRIM);
    const post = mack ? 3.369 : scania ? 1.776 : 1.609;
    let height = 1.146;

    for (const [y, , , , tone] of tiers) {
      if (y > height) line(post, height, post, y, 0.017, 0.14);
      height = Math.max(height, y);

      if (tone === TRIM) break;
    }
  }

  if (mack) {
    const hood = (z: number, x: number, h: number): Point[] => [
      [-x, 0.764, z],
      [x, 0.764, z],
      [x, h - 0.099, z],
      [x - 0.085, h, z],
      [-x + 0.085, h, z],
      [-x, h - 0.099, z],
    ];

    b.solid(
      hood(l - 1.979, 0.745, 2.113),
      hood(l - 0.075, 0.645, 1.961),
      PAINT
    );
    b.box(STEEL, 0, 1.374, l - 0.058, 1.24, 1.19, 0.081);
    b.box(0.052, 0, 1.366, l - 0.013, 1.086, 1.032, 0.025);

    if (b.detail) {
      for (let i = 0; i < 18; i++)
        b.box(0.209, 0, 0.898 + i * 0.054, l + 0.004, 1.072, 0.012, 0.011);
      b.box(0.614, 0, 1.401, l + 0.006, 0.028, 1.027, 0.02);
      b.box(0.074, 0, 1.974, l - 0.121, 0.457, 0.077, 0.06);
    }

    for (const s of [-1, 1]) {
      b.box(PAINT, s * 0.925, 1.179, l - 0.926, 0.584, 0.332, 1.643);
      b.box(PAINT, s * 0.923, 0.919, l - 0.186, 0.554, 0.398, 0.226);

      // Twin stacks, heat shields, intake canisters and a saddle tank.
      const post = (
        x: number,
        z: number,
        lo: number,
        hi: number,
        r: number,
        tone: number
      ) => {
        const end = (y: number): Point[] =>
          b
            .ring(0, 0, 0, r, b.detail ? 12 : 6)
            .map(([u, v]): Point => [s * x + u, y, l - z - v]);

        b.solid(end(lo), end(hi), tone);
      };

      post(1.068, 3.346, 0.828, 3.72, 0.076, STEEL);
      post(1.068, 3.346, 1.086, 2.466, 0.124, 0.19);
      post(1.017, 1.887, 1.104, 1.983, 0.159, 0.244);

      if (b.detail) {
        post(1.017, 1.887, 1.89, 1.962, 0.172, 0.504);
        post(1.068, 3.346, 3.706, 3.724, 0.059, TRIM);
        b.solid(
          b.ring(s * 0.887, 0.738, l - 3.994, 0.347, 16),
          b.ring(s * 0.887, 0.738, l - 2.496, 0.347, 16),
          STEEL
        );

        for (const z of [2.657, 3.789])
          b.strip(
            b.ring(s * 0.887, 0.738, l - z, 0.355, 16),
            b.ring(s * 0.887, 0.738, l - z + 0.066, 0.355, 16),
            TRIM
          );
        b.box(0.138, s * 1.053, 0.429, l - 2.377, 0.404, 0.073, 1.406);
        b.box(0.26, s * 1.047, 0.831, l - 2.199, 0.391, 0.067, 0.511);
        b.box(0.127, s * 0.927, 1.997, l - 2.95, 0.027, 0.05, 0.221);
      }
    }
  } else {
    b.box(PAINT, 0, 0.835, l - 1.194, 1.389, 0.581, 2.249);

    for (const s of [-1, 1]) {
      b.box(PAINT, s * 0.918, 0.835, l - 0.386, 0.511, 0.56, 0.677);
      b.box(PAINT, s * 0.925, 0.835, l - 2.166, 0.504, 0.561, 0.482);
    }

    // Scania's wide, stepped grille and wraparound sun visor.
    const rows = scania ? 4 : 3;

    for (let i = 0; i < rows; i++) {
      const y = 0.696 + i * 0.296,
        x = 0.733 + i * 0.059;

      b.cap(
        [
          [-x + 0.053, y, l - 0.021],
          [x - 0.053, y, l - 0.021],
          [x, y + 0.275, l - 0.021],
          [-x, y + 0.275, l - 0.021],
        ],
        0.034
      );

      if (b.detail)
        for (let k = 0; k < 3; k++)
          b.box(
            0.103,
            0,
            y + 0.061 + k * 0.069,
            l - 0.014,
            2 * x - 0.175,
            0.019,
            0.012
          );
    }

    if (b.detail) {
      b.box(TRIM, 0, scania ? 2.812 : 2.701, l - 0.127, 2.391, 0.138, 0.307);
      b.box(0.189, 0, scania ? 3.409 : 2.868, l - 0.318, 1.172, 0.159, 0.104);
      b.box(0.427, 0, scania ? 1.73 : 1.453, l - 0.002, 0.646, 0.074, 0.021);

      for (const s of [-1, 1]) {
        b.box(0.105, s * 1.208, 1.636, l - 1.532, 0.046, 0.147, 0.257);

        for (let i = 0; i < 3; i++)
          b.box(
            STEEL,
            s * 1.148,
            0.456 + 0.161 * i,
            l - 0.378,
            0.23,
            0.047,
            0.504
          );
      }
    }
  }

  if (b.detail)
    for (const s of [-1, 1]) {
      const z = v.axles.at(-1)!;

      const arch = (a: number, r: number, x: number): Point => [
        s * x,
        0.51 + r * Math.sin(a),
        z + r * Math.cos(a),
      ];

      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 12,
          c = ((i + 1) * Math.PI) / 12;

        b.quad(
          mack ? PAINT : 0.076,
          arch(a, 0.567, 1.227),
          arch(c, 0.567, 1.227),
          arch(c, 0.647, 1.227),
          arch(a, 0.647, 1.227),
          s < 0
        );
        b.quad(
          0.137,
          arch(a, 0.647, 1.227),
          arch(c, 0.647, 1.227),
          arch(c, 0.647, 0.71),
          arch(a, 0.647, 0.71),
          s < 0
        );
      }
    }

  b.box(mack ? STEEL : 0.095, 0, 0.527, l - 0.058, 2.403, 0.332, 0.15);

  for (const s of [-1, 1]) {
    const y = mack ? 0.997 : 0.692;
    b.box(TRIM, s * 0.961, y, l - 0.01, 0.473, 0.223, 0.036);
    b.box(0.723, s * 0.977, y, l + 0.011, 0.348, 0.128, 0.022);

    if (!b.detail) continue;
    const z = l - (mack ? 2.347 : 0.365);
    b.box(0.24, s * 0.967, y, l + 0.026, 0.031, 0.141, 0.014);
    b.box(TRIM, s * 1.336, 2.266, z, 0.159, 0.569, 0.185);
    b.box(0.384, s * 1.336, 2.266, z - 0.097, 0.121, 0.501, 0.022);

    for (const y of [2.033, 2.542])
      b.box(0.134, s * 1.119, y, z, 0.489, 0.042, 0.049);

    if (mack)
      for (let i = 0; i < 2; i++)
        b.box(
          0.158,
          s * (0.325 + i * 0.328),
          2.927,
          l - 2.255,
          0.099,
          0.096,
          0.227
        );
  }
}

function tank(b: Coachwork, back: number, front: number) {
  const n = b.detail ? 28 : 12;
  const ring = (z: number, r: number) => b.ring(0, 2.416, z, r, n, r * 0.943);

  const profile = [
    [back + 0.144, 0.684],
    [back + 0.196, 1.01],
    [back + 0.29, 1.125],
    [back + 0.427, 1.16],
    [front - 0.427, 1.16],
    [front - 0.29, 1.125],
    [front - 0.196, 1.01],
    [front - 0.144, 0.684],
  ];

  const rings = profile.map(([z, r]) => ring(z, r));
  b.cap(rings[0], 0.422, true);

  for (let i = 1; i < rings.length; i++)
    b.skin(rings[i - 1], rings[i], ALUMINIUM);
  b.cap(rings.at(-1)!, 0.422);

  if (!b.detail) return;

  for (let i = 0; i < 7; i++) {
    const z = back + 0.621 + (i * (front - back - 1.242)) / 6;
    b.skin(ring(z - 0.036, 1.177), ring(z + 0.036, 1.177), 0.185);
    b.box(0.163, 0, 1.332, z, 1.394, 0.243, 0.156);

    if (i % 2 === 1) b.box(STEEL, 0, 3.538, z, 0.648, 0.151, 0.642);
  }

  for (const s of [-1, 1]) {
    b.box(
      0.191,
      s * 0.429,
      3.505,
      (front + back) / 2,
      0.047,
      0.067,
      front - back - 0.93
    );
    b.box(STEEL, s * 0.241, 2.354, back + 0.064, 0.044, 2.721, 0.061);
    b.box(
      0.129,
      s * 1.136,
      1.331,
      (front + back) / 2,
      0.09,
      0.107,
      front - back - 0.721
    );
  }

  for (let i = 0; i < 10; i++)
    b.box(STEEL, 0, 1.167 + 0.265 * i, back + 0.058, 0.511, 0.036, 0.061);
  b.box(0.207, 0, 3.607, back + 0.292, 0.558, 0.053, 0.485);
}

function container(b: Coachwork, back: number, front: number, rig: boolean) {
  // Two 20 ft boxes on the skeletal trailer, one plain body on the rigid.
  const n = rig ? 2 : 1;
  const length = rig ? 6.058 : front - back - 0.056;
  const height = rig ? 2.591 : 2.56;
  const bottom = rig ? 1.339 : 1.24;
  const y = bottom + height / 2;

  for (let i = 0; i < n; i++) {
    const z = (front + back) / 2 + (i - (n - 1) / 2) * (length + 0.075);
    const end = z - length / 2;
    const grey = rig ? (i ? 0.336 : 0.18) : 0.67;
    b.box(grey, 0, y, z, 2.38, height, length);

    if (!b.detail) continue;

    for (const s of [-1, 1]) {
      for (const h of [bottom + 0.048, bottom + height - 0.048])
        b.box(0.228, s * 1.183, h, z, 0.072, 0.096, length);

      for (const t of [-1, 1])
        b.box(
          0.219,
          s * 1.174,
          y,
          z + t * (length / 2 - 0.048),
          0.09,
          height,
          0.091
        );

      if (rig)
        for (let j = 0; j < 24; j++) {
          const a = end + 0.24 + j * 0.242;

          const ridge = (h: number): Point[] => [
            [s * 1.189, h, a - 0.071],
            [s * 1.218, h, a - 0.042],
            [s * 1.218, h, a + 0.042],
            [s * 1.189, h, a + 0.071],
          ];

          const lo = ridge(bottom + 0.11),
            hi = ridge(bottom + height - 0.11);

          for (let k = 0; k < 3; k++)
            b.quad(grey, lo[k], hi[k], hi[k + 1], lo[k + 1], s < 0);

          if (s === 1)
            b.box(grey * 0.81, 0, y + height / 2, a, 2.201, 0.03, 0.071);
        }

      for (const x of [0.149, 0.886]) {
        b.box(0.47, s * x, y, end - 0.031, 0.038, height - 0.153, 0.058);

        for (const h of [-0.86, -0.373, 0.831])
          b.box(0.094, s * x, y + h, end - 0.067, 0.084, 0.066, 0.036);
      }

      b.box(0.53, s * 0.348, y - 0.419, end - 0.086, 0.431, 0.042, 0.03);
    }

    b.box(TRIM, 0, y, end - 0.012, 0.028, height, 0.028);
  }
}

function logging(b: Coachwork, back: number, front: number) {
  const centre = (back + front) / 2;

  for (let j = 0; j < 6; j++) {
    const z = back + 0.342 + (j * (front - back - 0.684)) / 5;
    b.box(0.167, 0, 1.289, z, 2.48, 0.17, 0.177);

    for (const s of [-1, 1])
      b.box(0.107, s * 1.182, 2.486, z, 0.112, 2.341, 0.133);
  }

  // Stagger the sawn ends and vary the diameters.
  if (!b.detail) {
    for (const side of [-1, 1]) {
      const z = centre + (side * (front - back)) / 4;
      const span = (front - back) / 2 - 0.297;

      for (let j = 0; j < 5; j++) {
        b.box(
          0.095 + 0.019 * j,
          0,
          1.59 + 0.376 * j,
          z,
          j % 2 ? 1.91 : 2.117,
          0.375,
          span
        );
      }

      for (const s of [-1, 1])
        b.box(0.386, 0, 2.341, z + (s * span) / 2, 2.102, 1.864, 0.022);
    }

    return;
  }

  const n = 10;

  for (let bank = 0; bank < 2; bank++) {
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 5 - (row % 2); col++) {
        const seed = (col * 7 + row * 3 + bank * 5) % 11;
        const x = (col - 2 + (row % 2) * 0.5) * 0.431;
        const y = 1.595 + row * 0.376;
        const z0 = (bank ? centre : back) + 0.052 + seed * 0.032;
        const z1 = (bank ? front : centre) - 0.382 + seed * 0.03;
        const radius = 0.209 + seed * 0.0011;
        const a = b.ring(x, y, z0, radius, n);
        const c = b.ring(x, y, z1, radius * 0.953, n);
        b.strip(a, c, 0.074 + 0.014 * seed);
        b.cap(a, 0.374 + 0.012 * seed, true);
        b.cap(c, 0.43);

        if (bank === 0)
          b.cap(
            b.ring(x + 0.012, y, z0 - 0.006, radius * 0.611, n),
            0.298,
            true
          );
      }
    }

    for (const dz of [1.446, 6.316]) {
      const z = (bank ? centre : back) + dz;
      b.box(TRIM, 0, 3.332, z, 1.823, 0.032, 0.068);

      for (const s of [-1, 1])
        b.box(TRIM, s * 1.097, 2.351, z, 0.036, 1.894, 0.068);
    }
  }
}

export function truckBody(b: Coachwork, v: Vehicle) {
  const l = v.length / 2;
  const front = -l + (v.deckLength ?? v.length - 2.52);
  cab(b, v);
  b.box(0.073, 0, 0.767, l - 3.544, 1.442, 0.414, 6.756);
  b.box(0.096, 0, 1.143, (-l + front) / 2, 1.494, 0.224, front + l);

  for (const s of [-1, 1]) {
    b.box(0.151, s * 1.161, 1.182, (-l + front) / 2, 0.145, 0.135, front + l);
    b.box(0.112, s * 0.689, 0.806, -l + 0.131, 0.105, 0.621, 0.129);
    b.box(TRIM, s * 0.911, 0.701, -l + 0.086, 0.551, 0.244, 0.182);
    b.box(0.222, s * 0.911, 0.734, -l - 0.008, 0.432, 0.083, 0.022);

    if (!b.detail) continue;
    b.box(0.12, s * 0.828, 0.939, front - 3.575, 0.243, 0.682, 0.159);
    b.box(0.276, s * 0.828, 0.591, front - 3.575, 0.354, 0.078, 0.345);
    const guard = v.tractor ? 5.64 : 4.114;

    for (const dz of [-1.22, 1.22])
      b.box(0.105, s * 1.132, 0.843, -l + guard + dz, 0.063, 0.697, 0.083);

    for (const y of [0.54, 0.837])
      b.box(0.182, s * 1.132, y, -l + guard, 0.08, 0.093, 2.816);

    for (const axle of v.axles) {
      b.box(TRIM, s * 0.82, 0.887, axle, 0.315, 0.556, 0.907);
      b.box(0.054, s * 0.981, 0.436, axle - 0.551, 0.48, 0.612, 0.062);
    }
  }

  b.box(0.21, 0, 0.469, -l + 0.112, 2.418, 0.114, 0.181);

  if (v.trailer === "Tanker") tank(b, -l, front);
  else if (v.trailer === "Logging") logging(b, -l, front);
  else container(b, -l, front, !!v.tractor);
}
