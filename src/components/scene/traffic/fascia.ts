import { Coachwork, STEEL, TRIM, type Point } from "./coachwork";
import type { Vehicle } from "./vehicles";
import type { Profile, profiles } from "./carProfiles";

// Length along the flank, distance from centre, drops below the bonnet
// or deck, and sweep up the wing. All measurements are in metres.
type Lamp = [
  depth: number,
  inner: number,
  lower: number,
  upper: number,
  rise: number,
];

type Lights = [front: Lamp, rear: Lamp];

const lights = {
  RAV4: [
    [0.424, 0.328, 0.184, 0.061, 0.116],
    [0.599, 0.298, 0.202, 0.095, 0.061],
  ],
  Prius: [
    [0.485, 0.515, 0.184, 0.122, 0.169],
    [0.463, 0.393, 0.201, 0.079, 0.024],
  ],
  Hilux: [
    [0.424, 0.461, 0.208, 0.067, 0.116],
    [0.174, 0.628, 0.279, 0.095, 0.024],
  ],
  "Model 3": [
    [0.437, 0.492, 0.137, 0.061, 0.19],
    [0.316, 0.32, 0.215, 0.087, 0.048],
  ],
  Swift: [
    [0.356, 0.571, 0.228, 0.071, 0.127],
    [0.267, 0.459, 0.277, 0.085, 0.04],
  ],
  Hiace: [
    [0.374, 0.533, 0.208, 0.055, 0.097],
    [0.139, 0.758, 0.216, 0.046, 0.024],
  ],
} satisfies Record<keyof typeof profiles, Lights>;

// Read the actual shoulder and bumper surface at lamp height. The same
// boundary vertex joins a lens across the end and around the corner.
export function fascia(
  b: Coachwork,
  v: Vehicle,
  p: Profile,
  ring: (z: number) => Point[],
  stations: number[]
) {
  const l = v.length / 2;

  const suv = v.name === "RAV4",
    pickup = v.name === "Hilux",
    ev = v.name === "Model 3";

  const swift = v.name === "Swift";

  const hiace = v.name === "Hiace",
    hybrid = v.name === "Prius";

  const flank = b.detail ? [3, 4, 5, 6, 7, 8] : [1, 2, 3];

  function surface(points: Point[], y: number): Point {
    for (let k = 1; k < flank.length; k++) {
      const a = points[flank[k - 1]],
        c = points[flank[k]];

      if (y > c[1] || c[1] <= a[1]) continue;
      const t = Math.max(0, (y - a[1]) / (c[1] - a[1]));

      return [a[0] + t * (c[0] - a[0]), y, a[2] + t * (c[2] - a[2])];
    }

    return points[flank.at(-1)!];
  }

  const front = ring(l),
    back = ring(-l);

  const face = (x: number, y: number, d = 0.006): Point => [
    x,
    y,
    surface(front, y)[2] + d,
  ];

  const tail = (x: number, y: number, d = 0.006): Point => [
    x,
    y,
    surface(back, y)[2] - d,
  ];

  // Split strips at the section changes so thin lines do not cut through
  // the paint when a bumper curves away from the viewer.
  const grille = (
    y: number,
    h: number,
    bot: number,
    mid: number,
    top: number,
    rows: number
  ) => {
    const edge = (t: number, side: number, d: number) => {
      const x =
        t < 0.36
          ? bot + ((mid - bot) * t) / 0.36
          : mid + ((top - mid) * (t - 0.36)) / 0.64;

      return face(side * x, y + t * h, d);
    };

    const n = b.detail ? 12 : 3;

    for (let j = 0; j < n; j++) {
      const a = j / n,
        c = (j + 1) / n;

      b.quad(
        TRIM,
        edge(a, -1, 0.009),
        edge(a, 1, 0.009),
        edge(c, 1, 0.009),
        edge(c, -1, 0.009)
      );
    }

    if (b.detail)
      for (let j = 1; j <= rows; j++) {
        const a = j / (rows + 1),
          c = a + 0.011 / h;

        b.quad(
          suv ? 0.142 : 0.116,
          edge(a, -1, 0.014),
          edge(a, 1, 0.014),
          edge(c, 1, 0.014),
          edge(c, -1, 0.014)
        );
      }
  };

  if (swift) swiftTrim(b, face, tail);
  else if (hiace) {
    grille(0.324, 0.528, 0.554, 0.576, 0.594, 7);
    bar(face, 0.054, 0.564, 0.447, 0.643, 0.021);
    bar(face, 0.624, 0.566, 0.849, 0.927, 0.017);
    bar(face, TRIM, 0.558, 0.918, 0.962, 0.019);
    bar(face, 0.491, 0.529, 0.969, 1.048, 0.014);
    bar(tail, TRIM, 0.337, 1.046, 1.111, 0.014);
  } else if (suv) grille(0.642, 0.259, 0.488, 0.514, 0.306, 5);
  else if (pickup) grille(0.637, 0.415, 0.478, 0.531, 0.411, 6);

  if (suv) grille(p.sill + 0.087, 0.287, 0.66, 0.535, 0.327, 2);
  else if (hybrid) grille(0.251, 0.134, 0.557, 0.557, 0.456, 2);
  else if (pickup) grille(0.457, 0.127, 0.602, 0.647, 0.521, 2);
  else if (ev) {
    // The intake runs along the rolled lower edge of the bumper.
    const n = b.detail ? 7 : 1;

    const opening = (t: number, top: boolean) => {
      const y = top ? 0.305 - 0.019 * t ** 6 : 0.227 + 0.054 * Math.abs(t) ** 3;

      return face(t * 0.558, y);
    };

    for (const s of [-1, 1]) {
      const edge = (i: number, top: boolean) => opening((s * i) / n, top);

      for (let i = 0; i < n; i++)
        b.quad(
          TRIM,
          edge(i, false),
          edge(i + 1, false),
          edge(i + 1, true),
          edge(i, true),
          s < 0
        );

      if (!b.detail) continue;
      const valance = (x: number, y: number) => tail(s * x, y, 0.012);
      b.quad(
        TRIM,
        valance(0, 0.314),
        valance(0.618, 0.314),
        valance(0.465, 0.435),
        valance(0, 0.435),
        s > 0
      );
      b.quad(
        0.183,
        valance(0.298, 0.443),
        valance(0.465, 0.443),
        valance(0.443, 0.461),
        valance(0.32, 0.461),
        s > 0
      );
    }
  }

  // Split the continuous light bars at the shoulder to keep each strip
  // flush against both the sloped hatch and the vertical panel below.
  function bar(
    at: typeof face,
    tone: number,
    half: number,
    y: number,
    top: number,
    d: number
  ) {
    b.quad(
      tone,
      at(-half, y, d),
      at(half, y, d),
      at(half, top, d),
      at(-half, top, d),
      at === tail
    );
  }

  if (hybrid) {
    bar(face, TRIM, 0.62, 0.555, 0.609, 0.012);
    bar(tail, TRIM, 0.629, p.rear - 0.201, p.rear - 0.079, 0.01);
    bar(tail, TRIM, 0.591, p.rear - 0.079, p.rear - 0.025, 0.01);

    if (b.detail) {
      bar(tail, 0.218, 0.657, p.rear - 0.153, p.rear - 0.133, 0.018);
      bar(tail, TRIM, 0.406, 0.427, 0.522, 0.014);
      bar(tail, TRIM, 0.606, 0.351, 0.428, 0.015);
      bar(face, STEEL, 0.557, 0.238, 0.254, 0.019);
    }
  }

  if (suv && b.detail) {
    b.quad(
      TRIM,
      face(-0.361, 0.907, 0.011),
      face(0.361, 0.907, 0.011),
      face(0.354, 0.926, 0.011),
      face(-0.354, 0.926, 0.011)
    );
    b.quad(
      -0.76,
      face(-0.586, 0.306, 0.012),
      face(0.586, 0.306, 0.012),
      face(0.561, 0.346, 0.015),
      face(-0.561, 0.346, 0.015)
    );
    bar(tail, TRIM, 0.411, p.rear - 0.195, p.rear - 0.116, 0.013);
  }

  if (pickup && b.detail) {
    bar(face, TRIM, 0.418, 1.046, 1.072, 0.016);
    bar(face, 0.049, 0.39, 0.933, 1.046, 0.018);
    bar(face, 0.101, 0.196, 0.969, 1.013, 0.022);
    bar(face, 0.078, 0.191, 0.715, 0.738, 0.018);
    bar(face, STEEL, 0.594, 0.453, 0.49, 0.022);
    bar(tail, TRIM, 0.153, 1.049, 1.113, 0.015);
    bar(tail, 0.16, 0.092, 1.067, 1.088, 0.018);
  }

  for (const sign of [1, -1]) {
    const head = sign > 0;
    const height = head ? p.nose : p.rear;

    const [depth, inner, lower, upper, rise] = lights[v.name][head ? 0 : 1];
    const near = head ? stations.toReversed() : stations;
    const rim = near.flatMap((z) => (l - sign * z < depth ? [ring(z)] : []));
    const at = head ? face : tail;

    const skew = swift
      ? head
        ? -0.105
        : 0.119
      : ev
        ? head
          ? -0.066
          : -0.069
        : hiace
          ? 0.017
          : suv
            ? 0.125
            : hybrid
              ? 0.021
              : 0.052;

    for (const s of [-1, 1]) {
      const reverse = s !== sign;

      const band = (tone: number, a: Point, c: Point, d: Point, e: Point) =>
        b.quad(tone, a, c, d, e, reverse);

      const inset = (x: number, t: number, offset: number) =>
        at(s * x, height - lower + (lower - upper) * t, offset);

      const ridgeSplit = 0.62;

      const lens = (points: Point[], t: number, offset: number): Point => {
        const z = points[b.detail ? 5 : 2][2];
        const f = Math.max(0, Math.min(1, (l - sign * z) / depth));

        // On the coarse mesh the shoulder is a sharp corner. Keep the
        // whole lamp on its lower face, tapering to the ridge at the tip.
        if ((ev || swift) && head && !b.detail) {
          const [x, y] = points[2];
          const drop = (1 - t) * (lower - upper) * (1 - f);

          return [s * (x + offset), y - drop, z + offset * (1 - f)];
        }

        const sweep = ev && head ? f * (0.62 + 0.38 * f) : f;
        const centre = height - (lower + upper) / 2 + rise * sweep;

        const half =
          (lower - upper) *
          0.5 *
          (1 - (swift ? (head ? 0.64 : 0.29) : 0.94) * f * f) *
          (ev && head ? 1 + 0.61 * Math.sin(Math.PI * f) : 1);

        const y = centre + (2 * t - 1) * half;
        const ridge = points[b.detail ? 6 : 2][1];

        const [x, h, q] = surface(
          points,
          (ev || swift) && head && t === ridgeSplit
            ? Math.max(centre - half, Math.min(centre + half, ridge))
            : y
        );

        return [s * (x + offset * 0.72), h, q + sign * offset * (1 - f)];
      };

      const stripe = (
        tone: number,
        lo: number,
        hi: number,
        d: number,
        dx: number
      ) => {
        const x = inner + dx;

        const start = (t: number) => inset(x + (head ? 1 - t : t) * skew, t, d);

        band(
          tone,
          start(lo),
          lens(rim[0], lo, d),
          lens(rim[0], hi, d),
          start(hi)
        );

        for (let j = 1; j < rim.length; j++) {
          const a = rim[j - 1],
            c = rim[j];

          band(
            tone,
            lens(a, lo, d),
            lens(c, lo, d),
            lens(c, hi, d),
            lens(a, hi, d)
          );
        }
      };

      if (swift && b.detail && !head) {
        // Adjacent lens bands share the same edges on the curved wing.
        // Keep the clear reversing strip between the smoked sections.
        stripe(TRIM, 0, 0.135, 0.014, 0);
        stripe(0.166, 0.135, 0.315, 0.014, 0);
        stripe(TRIM, 0.315, 0.412, 0.014, 0);
        stripe(0.436, 0.412, 0.547, 0.014, 0);
        stripe(TRIM, 0.547, 0.651, 0.014, 0);
        stripe(0.169, 0.651, 0.862, 0.014, 0);
        stripe(TRIM, 0.862, 1, 0.014, 0);
        continue;
      }

      if ((ev || swift) && head && b.detail) {
        // Split the lens at the change of slope on the wing. A single
        // chord between the edges would disappear into the sheet metal.
        stripe(TRIM, 0, ridgeSplit, 0.014, 0);
        stripe(TRIM, ridgeSplit, 1, 0.014, 0);
      } else if (!hiace || head)
        stripe(ev ? TRIM : suv ? 0.038 : 0.046, 0, 1, 0.009, 0);

      if (swift && b.detail) {
        stripe(0.61, 0.115, 0.247, 0.022, 0.013);
        stripe(0.21, 0.67, 0.862, 0.022, 0.012);
        const centre = inset(0.578, 0.483, 0.028);
        b.cap(b.ring(...centre, 0.032, 8), STEEL);
        b.cap(b.ring(...inset(0.578, 0.483, 0.03), 0.021, 8), TRIM);
        continue;
      }

      if (ev && b.detail) {
        if (head) {
          // The running light hooks up at the outside of the swept lens.
          const led = (j: number, top: boolean) => {
            const f = (l - rim[j][5][2]) / depth;
            const t = 0.21 + 0.5 * f ** 3 + (top ? 0.155 : 0);

            return lens(rim[j], t, 0.022);
          };

          band(
            0.875,
            inset(0.465, 0.34, 0.022),
            led(0, false),
            led(0, true),
            inset(0.471, 0.45, 0.022)
          );

          for (let i = 1; i < rim.length; i++)
            band(
              0.875,
              led(i - 1, false),
              led(i, false),
              led(i, true),
              led(i - 1, true)
            );
          continue;
        }

        // The two arms of each C return towards the centre of the boot.
        const lamp = (x: number, t: number) => inset(x, t, 0.019);
        const bright = 0.414;
        band(
          bright,
          lamp(0.345, 0.075),
          lamp(0.709, 0.075),
          lamp(0.664, 0.255),
          lamp(0.383, 0.255)
        );
        band(
          bright,
          lamp(0.664, 0.255),
          lamp(0.709, 0.075),
          lamp(0.686, 0.834),
          lamp(0.639, 0.743)
        );
        band(
          bright,
          lamp(0.324, 0.771),
          lamp(0.639, 0.743),
          lamp(0.686, 0.834),
          lamp(0.603, 0.931)
        );
        band(
          bright,
          lamp(0.324, 0.771),
          lamp(0.603, 0.931),
          lamp(0.363, 0.931),
          lamp(0.289, 0.794)
        );
      }

      if (hiace) {
        if (head) {
          stripe(0.475, 0.088, 0.896, 0.015, 0.017);

          if (b.detail) {
            const port = (x: number, y: number, d = 0.025) => face(s * x, y, d);
            band(
              0.071,
              port(0.636, 0.383),
              port(0.791, 0.394),
              port(0.814, 0.714),
              port(0.698, 0.677)
            );
            band(
              TRIM,
              port(0.68, 0.411, 0.03),
              port(0.765, 0.414, 0.03),
              port(0.774, 0.662, 0.03),
              port(0.718, 0.641, 0.03)
            );
            band(
              0.758,
              inset(0.615, 0.19, 0.023),
              inset(0.744, 0.19, 0.023),
              inset(0.782, 0.719, 0.023),
              inset(0.633, 0.701, 0.023)
            );
          }
        } else {
          hiaceTailLight(b, s, l);

          if (b.detail) {
            band(
              -0.443,
              tail(s * 0.708, 0.472),
              tail(s * 0.721, 0.472),
              tail(s * 0.744, 1.211),
              tail(s * 0.731, 1.211)
            );
          }
        }

        continue;
      }

      if (!b.detail) continue;

      if (suv) stripe(head ? 0.71 : 0.164, 0.21, 0.37, 0.017, 0.024);
      else if (hybrid) stripe(head ? 0.87 : 0.218, 0.39, 0.56, 0.018, 0.012);
      else if (!ev) stripe(head ? 0.75 : 0.238, 0.53, 0.79, 0.017, 0.024);

      if (head) {
        if (suv) {
          band(
            0.34,
            inset(inner + 0.142, 0.45, 0.019),
            inset(inner + 0.236, 0.45, 0.019),
            inset(inner + 0.255, 0.734, 0.019),
            inset(inner + 0.162, 0.734, 0.019)
          );
        } else if (!hybrid) {
          band(
            0.48,
            inset(inner + 0.095, 0.174, 0.019),
            inset(inner + 0.164, 0.174, 0.019),
            inset(inner + 0.167, 0.484, 0.019),
            inset(inner + 0.093, 0.484, 0.019)
          );
        }

        if (suv || pickup) {
          const x = 0.647,
            y = p.sill + (suv ? 0.354 : 0.367);

          const cut = (dx: number, h: number) =>
            face(s * (x + dx), y + h, 0.015);

          if (suv) {
            band(
              0.063,
              cut(0.005, -0.119),
              cut(0.069, -0.096),
              cut(0.048, 0.119),
              cut(-0.062, 0.124)
            );
            band(
              0.132,
              cut(-0.057, 0.09),
              cut(0.025, 0.112),
              cut(0.038, 0.125),
              cut(-0.17, 0.136)
            );
          } else {
            const surround = (x: number, h: number) => face(s * x, h, 0.017);
            band(
              TRIM,
              surround(0.462, 0.917),
              surround(0.519, 0.901),
              surround(0.506, 1.054),
              surround(0.398, 1.06)
            );
            band(
              0.078,
              surround(0.228, 0.651),
              surround(0.33, 0.651),
              surround(0.218, 0.737),
              surround(0.169, 0.737)
            );

            band(
              TRIM,
              cut(-0.091, -0.027),
              cut(0.094, -0.098),
              cut(0.119, 0.106),
              cut(0.009, 0.061)
            );
          }

          const centre = face(s * x, y, 0.018);
          b.cap(b.ring(...centre, 0.031, 12), suv ? 0.198 : 0.534);
        }

        if (hybrid) {
          // Return the thin daytime running lamp toward the bonnet.
          const hook = (x: number, h: number) => face(s * x, h, 0.026);
          const pocket = (x: number, h: number) => face(s * x, h, 0.017);
          band(
            TRIM,
            pocket(0.558, 0.573),
            pocket(0.663, 0.601),
            pocket(0.662, 0.655),
            pocket(0.427, 0.655)
          );
          band(
            0.815,
            hook(0.514, 0.641),
            hook(0.625, 0.641),
            hook(0.662, 0.653),
            hook(0.444, 0.653)
          );
          band(
            0.815,
            hook(0.554, 0.589),
            hook(0.581, 0.589),
            hook(0.494, 0.646),
            hook(0.446, 0.648)
          );
          band(
            TRIM,
            hook(0.498, 0.282),
            hook(0.626, 0.271),
            hook(0.605, 0.314),
            hook(0.522, 0.32)
          );
        }
      } else {
        const h = p.rear - 0.358;
        const path = (x: number, y: number) => tail(s * x, y, 0.011);

        // These outlines run up the inside edge first, clockwise on +x.
        const outline = (
          tone: number,
          a: Point,
          c: Point,
          d: Point,
          e: Point
        ) => b.quad(tone, a, c, d, e, s < 0);

        if (pickup) {
          const x = 0.696;
          const waist = back[5][1];
          const bottom = h - 0.174;
          outline(
            0.066,
            path(x - 0.05, bottom),
            path(x - 0.054, waist),
            path(x + 0.047, waist),
            path(x + 0.05, bottom + 0.035)
          );

          for (const y of [h - 0.081, h + 0.084]) {
            const reflector = (dx: number, dy: number) =>
              tail(s * (x + dx), y + dy, 0.018);

            outline(
              0.315,
              reflector(-0.029, -0.023),
              reflector(-0.029, 0.023),
              reflector(0.031, 0.023),
              reflector(0.031, -0.023)
            );
          }
        }

        if (hybrid) {
          outline(
            TRIM,
            path(0.613, 0.724),
            path(0.535, 0.866),
            path(0.645, 0.865),
            path(0.632, 0.708)
          );
        }

        if (ev) {
          // The boot lid rounds into the bumper below the plate.
          const seam = [
            [0, 0.566],
            [0.456, 0.566],
            [0.507, 0.579],
            [0.531, 0.617],
            [0.568, 0.842],
          ];

          for (let i = 1; i < seam.length; i++) {
            const [x, y] = seam[i - 1],
              [u, v] = seam[i];

            outline(
              -0.39,
              path(x, y),
              path(x - (x ? 0.007 : 0), y + 0.007),
              path(u - 0.007, v + 0.007),
              path(u, v)
            );
          }

          continue;
        }

        const x = pickup ? 0.627 : hybrid ? 0.541 : 0.602;
        const low = pickup ? 0.589 : suv ? 0.707 : 0.639;
        const end = x - (pickup ? 0 : hybrid ? 0.059 : 0.124);
        outline(
          -0.37,
          path(end, low),
          path(x, p.rear - 0.19),
          path(x + 0.012, p.rear - 0.19),
          path(end + 0.012, low)
        );
        outline(
          -0.39,
          path(0, low),
          path(0, low + 0.012),
          path(end, low + 0.012),
          path(end + 0.012, low)
        );
      }
    }
  }

  if (!b.detail || swift) return;

  for (const sign of [1, -1]) {
    if (ev && sign > 0) continue;
    const at = sign === 1 ? face : tail;

    const y =
      sign > 0
        ? p.sill +
          (hiace || suv ? 0.308 : hybrid ? 0.27 : pickup ? 0.223 : 0.246)
        : hybrid
          ? 0.437
          : pickup
            ? 0.483
            : p.rear - 0.381;

    const plate = (half: number, h: number, d: number, tone: number) => {
      if (sign < 0 && (pickup || hybrid)) {
        // The plate is vertical even where the lower valance rolls away.
        const z = -l - (pickup ? 0.038 : 0.009) - d;
        b.quad(
          tone,
          [-half, y - h, z],
          [-half, y + h, z],
          [half, y + h, z],
          [half, y - h, z]
        );
      } else {
        bar(at, tone, half, y - h, y + h, hiace && sign > 0 ? 0.014 + d : d);
      }
    };

    plate(0.196, 0.067, 0.016, 0.044);
    plate(0.18, 0.054, 0.02, 0.748);
  }

  if (hiace) {
    bar(tail, 0.109, 0.699, 0.469, 0.482, 0.013);
    bar(tail, TRIM, 0.27, 1.346, 1.369, -0.003);

    return;
  }

  if (hybrid || pickup || ev) return;
  const ledge = p.rear - 0.262;
  b.quad(
    0.142,
    tail(-0.466, ledge + 0.017),
    tail(0.466, ledge + 0.017),
    tail(0.404, ledge),
    tail(-0.404, ledge)
  );
  b.box(TRIM, 0, ledge - 0.022, -l - 0.009, 0.198, 0.033, 0.027);
}

// The light continues around the corner and narrows into the rear pillar
// above the liftgate crease. The silver reversing lens sits between bands.
function hiaceTailLight(b: Coachwork, side: number, l: number) {
  const section = (height: number, taper: number): Point[] => {
    const depth = -l - 0.019 + taper * 0.043;

    return [
      [side * (0.742 - taper * 0.014), height, depth],
      [side * (0.867 - taper * 0.059), height, depth],
      [side * (0.919 - taper * 0.082), height, depth + 0.077],
      [side * (0.953 - taper * 0.11), height, depth + 0.168],
      [side * 0.717, height, depth + 0.159],
    ];
  };

  const slices = b.detail
    ? [
        [0.707, 0],
        [0.784, 0],
        [0.969, 0],
        [1.212, 0],
        [1.423, 1],
      ]
    : [
        [0.707, 0],
        [1.212, 0],
        [1.423, 1],
      ];

  let last: Point[] = [];

  for (const [y, t] of slices) {
    const edge = section(y, t);

    if (side > 0) edge.reverse();

    if (last.length) b.strip(last, edge, y === 0.969 ? 0.384 : 0.071);
    else b.cap(edge, TRIM, true);
    last = edge;
  }

  b.cap(last, 0.102);
}

// The Swift has a single rounded grille with a narrow intake underneath.
// Sample the same rolled bumper surfaces as the lamps and the hatch.
type Surface = (x: number, y: number, offset?: number) => Point;

function swiftTrim(b: Coachwork, face: Surface, tail: Surface) {
  const rows = b.detail
    ? [
        [0.357, 0.274],
        [0.376, 0.345],
        [0.416, 0.391],
        [0.522, 0.414],
        [0.587, 0.407],
        [0.625, 0.35],
        [0.653, 0.219],
        [0.659, 0.109],
      ]
    : [
        [0.357, 0.301],
        [0.45, 0.398],
        [0.582, 0.402],
        [0.655, 0.217],
      ];

  for (let i = 1; i < rows.length; i++) {
    const [y, x] = rows[i - 1],
      [h, w] = rows[i];

    b.quad(TRIM, face(-x, y), face(x, y), face(w, h), face(-w, h));

    if (b.detail)
      for (const s of [-1, 1]) {
        b.quad(
          0.104,
          face(s * x, y),
          face(s * (x + 0.014), y),
          face(s * (w + 0.014), h),
          face(s * w, h),
          s < 0
        );
      }
  }

  b.quad(
    TRIM,
    face(-0.529, 0.245),
    face(0.529, 0.245),
    face(0.397, 0.315),
    face(-0.397, 0.315)
  );

  if (!b.detail) return;

  // Short staggered bars suggest the cellular grille without modelling
  // the interior of every opening.
  for (let i = 0; i < 4; i++) {
    const y = 0.419 + 0.057 * i;

    for (let j = -3; j <= 3; j++) {
      const x = (j + (i % 2) * 0.5) * 0.107;

      if (Math.abs(x) > 0.337) continue;
      b.quad(
        0.112,
        face(x - 0.029, y, 0.012),
        face(x + 0.029, y, 0.012),
        face(x + 0.04, y + 0.009, 0.012),
        face(x - 0.04, y + 0.009, 0.012)
      );

      for (const s of [-1, 1]) {
        b.quad(
          0.072,
          face(x + s * 0.029, y, 0.012),
          face(x + s * 0.056, y + 0.033, 0.012),
          face(x + s * 0.056, y + 0.044, 0.012),
          face(x + s * 0.026, y + 0.009, 0.012),
          s < 0
        );
      }
    }
  }

  for (const s of [-1, 1]) {
    const path = (x: number, y: number) => tail(s * x, y, 0.011);
    b.quad(
      -0.314,
      path(0, 0.672),
      path(0, 0.682),
      path(0.36, 0.682),
      path(0.363, 0.672),
      s < 0
    );
    b.quad(
      -0.314,
      path(0.363, 0.672),
      path(0.36, 0.682),
      path(0.402, 0.698),
      path(0.41, 0.69),
      s < 0
    );
    b.quad(
      -0.314,
      path(0.41, 0.69),
      path(0.402, 0.698),
      path(0.466, 0.78),
      path(0.477, 0.78),
      s < 0
    );
    b.quad(
      0.077,
      path(0.425, 0.381),
      path(0.455, 0.442),
      path(0.648, 0.442),
      path(0.634, 0.381),
      s < 0
    );
    b.quad(
      0.214,
      tail(s * 0.463, 0.396, 0.016),
      tail(s * 0.479, 0.426, 0.016),
      tail(s * 0.625, 0.426, 0.016),
      tail(s * 0.615, 0.396, 0.016),
      s < 0
    );
    b.quad(
      -0.252,
      face(0, 0.772),
      face(s * 0.511, 0.783),
      face(s * 0.511, 0.791),
      face(0, 0.78),
      s < 0
    );
  }

  b.quad(
    -0.4,
    tail(-0.315, 0.341),
    tail(-0.295, 0.39),
    tail(0.295, 0.39),
    tail(0.315, 0.341)
  );
  b.quad(
    -0.4,
    tail(-0.295, 0.39),
    tail(-0.252, 0.558),
    tail(0.252, 0.558),
    tail(0.295, 0.39)
  );

  for (const at of [face, tail]) {
    const back = at === tail;
    const y = back ? 0.449 : 0.443;

    const plate = (w: number, h: number, d: number, tone: number) =>
      b.quad(
        tone,
        at(-w, y - h, d),
        at(w, y - h, d),
        at(w, y + h, d),
        at(-w, y + h, d),
        back
      );

    plate(0.19, 0.067, 0.018, TRIM);
    plate(0.177, 0.056, 0.021, 0.694);
  }
}
