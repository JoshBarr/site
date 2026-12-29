// What public buildings' walls are of, and how pale, by eye off photos of them
// (public-walls.txt). Everything else goes by a survey, or by chance
// (../../cities/wellington/facade.ts), and by photos from the air
// (../build_wall_tones.py).
import { readFile } from "node:fs/promises";
import { createJiti } from "jiti";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import {
  beside,
  blockOf,
  blocksOn,
  sharesOn,
  trianglesOf,
} from "../modelled.mjs";
import { graded, MAPPED, nameOf } from "./large.mjs";

const { CLADDING, SEED_RANDOM, WALL_TONES } = createJiti(import.meta.url)(
  "../../../src/components/scene/buildings/seed.ts"
);

/** The grades of the first tone and the last, as build_wall_tones.py's. */
const [BLACK, WHITE] = [1.5, 9.25];

/** Where the walls' tone is in a seed, and their cladding in a material. */
const TONE = SEED_RANDOM / WALL_TONES;
const KIND = 256;

/** The least of a building's outline that its block has a roof over. */
const COVERED = 0.6;

const areaOf = (ring) =>
  Math.abs(
    ring.reduce((sum, [x, z], i) => {
      const [u, w] = ring.at(i - 1);

      return sum + (u * z - x * w) / 2;
    }, 0)
  );

const toneOf = (grade) =>
  Math.round(
    Math.min(Math.max((grade - BLACK) / (WHITE - BLACK), 0), 1) *
      (WALL_TONES - 1)
  );

/** Each building graded: its outline in the scene's metres, and its walls. */
export async function readWalls([east, north]) {
  const read = (name) => readFile(`${import.meta.dirname}/${name}`, "utf8");
  const sites = JSON.parse(await read("public.json"));
  const lines = (await read("public-walls.txt")).split("\n");

  return lines.flatMap((line) => {
    const [words] = line.split("#");

    if (!words.trim()) return [];
    const [site, kind, grade] = words.trim().split(/\s+/);

    const left = grade === "-";

    if (
      !sites[site] ||
      !(kind in CLADDING) ||
      !(left || (grade >= 0 && grade <= 10))
    )
      throw Error("No such walls: " + line);

    return {
      ring: sites[site].ring.map(([e, n]) => [e - east, north - n]),
      kind: CLADDING[kind],
      tone: left ? undefined : toneOf(Number(grade)),
    };
  });
}

/** Gives a tile's graded buildings their walls. Whether there were any. */
export function dress(tile, walls, frame) {
  const near = walls.filter(({ ring }) => beside(ring, frame));

  if (!near.length) return false;
  const { words, material } = tile;
  const triangles = trianglesOf(tile, frame);
  const given = new Map();
  const joined = [];

  for (const own of near) {
    const blocks = blocksOn(tile, [own.ring], frame, triangles);

    if (!blocks.size) joined.push(own);

    for (const block of blocks) if (!given.has(block)) given.set(block, own);
  }

  // One that's a block with its neighbours: what they're of is a guess, so it
  // may as well be this, but how pale has been read off them all.
  for (const { ring, kind } of joined) {
    const [block] = [...sharesOn(tile, [ring], frame, triangles)].toSorted(
      ([, p], [, q]) => q.roof - p.roof
    );

    if (block?.[1].roof > areaOf(ring) * COVERED && !given.has(block[0]))
      given.set(block[0], { kind });
  }

  if (!given.size) return false;

  const toned = (seed, tone) =>
    tone === undefined
      ? seed
      : seed - (seed % SEED_RANDOM) + (seed % TONE) + tone * TONE;

  for (let v = 0; v < material.length; v++) {
    const own = given.get(blockOf(nameOf(words, v)));

    if (!own) continue;
    words[6 * v + 5] = toned(words[6 * v + 5], own.tone);

    graded.add(nameOf(words, v));

    if (!(words[6 * v + 4] & MAPPED))
      material[v] = (material[v] & ~(3 * KIND)) | (own.kind * KIND);
  }

  const [count, bytes] = tile.h.subarray(6, 8);

  if (!count) return true;
  const lights = new Uint16Array(count * 8);
  MeshoptDecoder.decodeVertexBuffer(
    new Uint8Array(lights.buffer),
    count,
    16,
    tile.lights.subarray(0, bytes)
  );

  for (let i = 0; i < lights.length; i += 8) {
    const own = given.get(blockOf(lights[i + 2] * 65536 + lights[i + 4]));

    if (own) lights[i + 4] = toned(lights[i + 4], own.tone);
  }

  const encoded = MeshoptEncoder.encodeVertexBuffer(
    new Uint8Array(lights.buffer),
    count,
    16
  );

  tile.lights = new Uint8Array(Math.ceil(encoded.length / 4) * 4);
  tile.lights.set(encoded);
  tile.h = tile.h.slice();
  tile.h[7] = encoded.length;

  return true;
}
