import type { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import type { Place } from "./plan";
import type { Look, PaneBuilder, Station } from "./shapes";
import { roll } from "./weathered";

// What the buildings on The Terrace share: windows with their sills, by the
// dozen, and walls and glass that go round a bend.

const PANES: Look = { tone: 0.04, day: 0.62, night: 0.16, mesh: 0 };

export const both = [-1, 1];

/** A smooth line's stations, the way out from it turning as it does. */
export const stations = (line: readonly Place[]): Station[] =>
  line.map((at, i) => {
    const p = line[Math.max(i - 1, 0)];
    const q = line[Math.min(i + 1, line.length - 1)];
    const [dx, dz] = [q[0] - p[0], q[1] - p[1]];
    const length = Math.hypot(dx, dz);

    return { at, out: [-dz / length, dx / length] };
  });

/** An upright strip of wall round a line, `off` m out from it. */
export function wrap(
  b: ModelBuilder,
  line: readonly Place[],
  [low, high]: Span,
  off = 0
) {
  course(
    b,
    line,
    [
      [off, low],
      [off, high],
    ],
    { caps: false }
  );
}

/** Glass round a line, a pane to each of its lengths, all lit together. */
export function bent(
  b: ModelBuilder,
  glass: PaneBuilder,
  line: readonly Place[],
  [sill, top]: Span,
  {
    off = -0.1,
    rows = 1,
    lit = 0.5,
    glow = 0x8c,
    behind = 0x38,
    seed = sill * 31 + line[0][0] * 7,
  }: {
    off?: number;
    rows?: number;
    lit?: number;
    glow?: number;
    behind?: number;
    seed?: number;
  } = {}
) {
  const tone = Math.round(glow * (0.6 + 0.4 * roll(seed * 100 + 9)));
  b.use(
    behind * 0x010101,
    (roll(seed * 100 + 5) < lit ? tone : 0x0c) * 0x010101
  );
  wrap(b, line, [sill, top], off - 0.05);
  const round = stations(line);

  for (let i = 1; i < round.length; i++)
    glass.bay(round[i - 1], round[i], {
      bay: i - 1,
      off,
      foot: [sill, sill],
      head: [top, top],
      sill,
      rise: rows > 1 ? (top - sill) / rows : 0,
      lookAt: PANES,
    });
}

/** Windows in a wall cut for them, each with a sill if there's a grey for it. */
export function windows(
  e: Elevation,
  glass: PaneBuilder,
  holes: readonly Opening[],
  {
    v = -0.1,
    across = 2,
    rows = 1,
    lit = 0.45,
    glow = 0x8c,
    behind = 0x38,
    sill,
    face = 0,
    out = 0.07,
    high = 0.1,
  }: {
    v?: number;
    across?: number;
    rows?: number;
    lit?: number;
    glow?: number;
    behind?: number;
    sill?: number;
    /** The wall's face, m out, and the sill from that. */
    face?: number;
    out?: number;
    high?: number;
  } = {}
) {
  for (const { u, y } of holes) {
    e.glaze(
      glass,
      { u, y },
      {
        v,
        across,
        rise: rows > 1 ? (y[1] - y[0]) / rows : 0,
        lit,
        glow,
        behind,
        look: PANES,
      }
    );

    if (sill === undefined) continue;
    e.b.use(sill);
    e.moulding(
      [u[0] - 0.08, u[1] + 0.08],
      [
        [face, y[0] - high],
        [face + out, y[0] - high],
        [face + out, y[0]],
        [v, y[0]],
      ],
      false
    );
  }
}
