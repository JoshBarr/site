// Which sidings are laid in a street, and how high: for settle.ts.
import type { NetworkFile } from "../../src/components/scene/trains/network";

/** Easting and northing. */
export type Place = [number, number];

export type Surface = (
  places: Place[]
) => Promise<{ y: number; street: boolean }[]>;

/** The flag's bit, after build_rail.mjs's own. */
const STREET = 16;

/** Rails stay in the seal between two streets this near along them, m. */
const GAP = 45;

/** They come up out of it onto ballast over this far, m. */
const RAMP = 25;

/** A level crossing's deck goes up to the track: leave that alone, m. */
const DECKED = 20;

/** Along each track, places are looked at about this far apart, m. */
const STEP = 1.5;

/** Seal isn't flat between a siding's own points: in it, they're this near, m. */
const FINE = 2;

/**
 * The network with its street track flagged, in ways of its own, and lowered
 * into the drawn surface, dips and all; `bed` is how far a track bed there is above it,
 * world metres, and `scale` the terrain's.
 */
export async function settle(
  file: NetworkFile,
  surface: Surface,
  crossings: number[][],
  { bed, scale }: { bed: number; scale: number }
): Promise<NetworkFile> {
  const { model, electrified = 0, bridge, tunnel } = file.flags;
  const running = electrified | bridge | tunnel;

  const at = (i: number): Place => [file.nodes[i * 3], file.nodes[i * 3 + 1]];

  const apart = ([a, b]: Place, [c, d]: Place) => Math.hypot(a - c, b - d);

  const decked = (p: Place) =>
    crossings.some(([e, n]) => apart(p, [e, n]) < DECKED);

  // --- Each piece of siding, and whether it's anywhere on a street. ---

  interface Piece {
    a: number;
    b: number;
    length: number;
    street: boolean;
  }

  const pieces: Piece[] = [];
  const places: Place[] = [];
  const owner: Piece[] = [];
  const touching = new Map<number, Piece[]>();

  const sidings = file.ways.filter(
    ([flags]) => flags & model && !(flags & running)
  );

  for (const [flags, ...points] of sidings)
    for (let k = 1; k < points.length; k++) {
      const [a, b] = [points[k - 1], points[k]];
      const [p, q] = [at(a), at(b)];

      const piece: Piece = {
        a,
        b,
        length: apart(p, q),
        // Laid the last time: its points are finer now, and would tell less.
        street: Boolean(flags & STREET),
      };

      pieces.push(piece);

      for (const i of [a, b])
        touching.set(i, [...(touching.get(i) ?? []), piece]);

      if (decked(p) || decked(q)) continue;
      const count = Math.max(Math.ceil(piece.length / STEP), 1);

      for (let s = 0; s <= count; s++) {
        places.push([
          p[0] + ((q[0] - p[0]) * s) / count,
          p[1] + ((q[1] - p[1]) * s) / count,
        ]);
        owner.push(piece);
      }
    }

  (await surface(places)).forEach(({ street }, i) => {
    if (street) owner[i].street = true;
  });

  // --- And between two streets that are close along the track. ---

  /** The way back along the track to the nearest street, and how far. */
  const reach = (limit: number) => {
    const back = new Map<number, { far: number; from: number; by?: Piece }>();

    const open = pieces
      .filter(({ street }) => street)
      .flatMap(({ a, b }) => [a, b]);

    for (const i of open) back.set(i, { far: 0, from: i });

    while (open.length) {
      open.sort((i, j) => back.get(j)!.far - back.get(i)!.far);
      const i = open.pop()!;
      const { far, from } = back.get(i)!;

      for (const piece of touching.get(i)!) {
        const j = piece.a === i ? piece.b : piece.a;
        const next = far + piece.length;

        if (next > limit || next >= (back.get(j)?.far ?? Infinity)) continue;
        back.set(j, { far: next, from, by: piece });
        open.push(j);
      }
    }

    return back;
  };

  const near = reach(GAP);
  const joined: Piece[] = [];

  for (const piece of pieces) {
    if (piece.street) continue;
    const [a, b] = [near.get(piece.a), near.get(piece.b)];

    // Met from both sides, by two different ends of street track.
    if (!a || !b || a.from === b.from) continue;

    if (a.by === piece || b.by === piece) continue;

    if (a.far + b.far + piece.length > GAP) continue;
    joined.push(piece);

    for (let i of [piece.a, piece.b])
      for (let by = near.get(i)!.by; by; by = near.get(i)!.by) {
        joined.push(by);
        i = by.a === i ? by.b : by.a;
      }
  }

  for (const piece of joined) piece.street = true;

  // --- More points in the street, by the two they're between. ---

  const nodes = [...file.nodes];
  const between = new Map<string, number[]>();

  for (const { a, b, length } of pieces.filter(({ street }) => street)) {
    const [p, q] = [at(a), at(b)];
    const own: number[] = [];
    // A little over isn't split, or rounding would have it split again.
    const count = Math.ceil(length / FINE - 0.1);

    for (let s = 1; s < count; s++) {
      own.push(nodes.length / 3);

      for (const k of [0, 1])
        nodes.push(
          Math.round((p[k] + ((q[k] - p[k]) * s) / count) * 100) / 100
        );
      nodes.push(0);
    }

    between.set(a + "," + b, own);
  }

  // --- Heights: flush in the street, and up out of it beyond. ---

  const ramp = [...between.values()].flat().map((i) => ({ i, far: 0 }));

  for (const [i, { far }] of reach(RAMP)) if (far < RAMP) ramp.push({ i, far });

  const drawn = await surface(
    ramp.map(({ i }) => [nodes[i * 3], nodes[i * 3 + 1]])
  );

  ramp.forEach(({ i, far }, k) => {
    const y = drawn[k].y + bed * (1 - far / RAMP);
    nodes[i * 3 + 2] = Math.round((y / scale) * 1000) / 1000;
  });

  // --- Ways: street track in its own, new ones after those there were. ---

  const added: number[][] = [];

  const ways = file.ways.map((way) => {
    const [flags, ...points] = way;

    if (!sidings.includes(way)) return way;
    const runs: number[][] = [];
    let last: boolean | undefined;

    for (let k = 1; k < points.length; k++) {
      const own = between.get(points[k - 1] + "," + points[k]);
      const laid = own !== undefined;

      if (laid !== last)
        runs.push([laid ? flags | STREET : flags & ~STREET, points[k - 1]]);
      runs[runs.length - 1].push(...(own ?? []), points[k]);
      last = laid;
    }

    added.push(...runs.slice(1));

    return runs[0];
  });

  return {
    ...file,
    flags: { ...file.flags, street: STREET },
    nodes,
    ways: [...ways, ...added],
  };
}
