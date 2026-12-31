import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { Worker } from "node:worker_threads";
import { brotliDecompressSync } from "node:zlib";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { BufferAttribute, BufferGeometry } from "three/webgpu";
import { readPack } from "../../src/components/scene/assets/modelPack";
import { encodePack } from "./pack";
import { cornersOf, leftOut, plainer } from "./plainer";
import { inLine } from "./inLine";
import { type Nearby, type Panes, panesOf } from "./panes";
import { withoutRooms } from "./rooms";

// How a building, monument or umbrella modelled by hand comes down with
// distance. Close to, all of it's drawn, with the rooms behind its glass. Past
// that it's a shell with solid panes, and plainer from one level of the city's
// tiles to the next (../cities/wellington/buildings.ts).

/** How narrow the faces are that each leaves out, m. */
const NEAR = 0.1;
const FAR = 0.3;
const DISTANT = 0.5;

/** And how much coarser its panes are cut for the last two. */
const GRAIN = 3;

/** Panes in line are made one if they look within this of each other, of 255. */
const ALIKE = 4;
const ALIKE_FAR = 12;

/** A simpler mesh is only kept if it has less of the last one's faces than this. */
const WORTH = 0.9;

/** What's been made before, by what it was made from. */
const KEPT = ".cache/modelled/";

const RECIPE = ["plainer", "steps", "rooms", "panes", "inLine", "rays"].map(
  (name) => "scripts/models/" + name + ".ts"
);

/** A model as it's written, its corners in threes: see ModelBuilder. */
export interface Model {
  solid: BufferGeometry;
  glass?: BufferGeometry;
  /** Gone from this far off, m a pixel. */
  limit: number;
}

/** What there is to draw of it at each level of the tiles. */
const PIECES = [
  // Close to: all of it.
  "shell",
  "rooms",
  "panes",
  // Past that, at the finest level,
  "near",
  "nearPanes",
  // and from afar.
  "far",
  "distant",
  "farPanes",
] as const;

export type Pieces = Partial<
  Record<(typeof PIECES)[number], BufferGeometry>
> & {
  /** Its panes are solid from this far off, m a pixel. */
  open: number;
};

/**
 * Its corners once each, on a 1 mm grid and with its normals to a third of a
 * degree, which halves what there is to download.
 */
function tidied(shape: BufferGeometry) {
  for (const [name, steps] of [
    ["position", 1024],
    ["normal", 256],
    ["pane", 1024],
  ] as const) {
    const values = shape.getAttribute(name);

    if (!values || !(values.array instanceof Float32Array)) continue;
    const { array } = values;

    for (let i = 0; i < array.length; i++)
      array[i] = Math.round(array[i] * steps) / steps;
  }

  return mergeVertices(shape, 1e-4);
}

/**
 * What's solid, in 20 bytes a corner instead of 48. It's all grey, so its
 * colour and its glow are a number each, together in `tone`.
 */
function slim(source: BufferGeometry) {
  const shape = tidied(source);
  const { count } = shape.getAttribute("position");
  const normal = shape.getAttribute("normal");
  const colour = shape.getAttribute("color");
  const glow = shape.getAttribute("glow");
  const facing = new BufferAttribute(new Int8Array(4 * count), 4, true);
  const tone = new BufferAttribute(new Uint16Array(2 * count), 2, true);

  for (let i = 0; i < count; i++) {
    facing.setXYZ(i, normal.getX(i), normal.getY(i), normal.getZ(i));
    tone.setXY(i, colour.getX(i), glow.getX(i));
  }

  const own = new BufferGeometry();
  own.setAttribute("position", shape.getAttribute("position"));
  own.setAttribute("normal", facing);
  own.setAttribute("tone", tone);
  own.setIndex(shape.index);

  return own;
}

/** A pane's corners are its own already. */
function rounded(shape: BufferGeometry) {
  for (const name of ["position", "pane"]) {
    const { array } = shape.getAttribute(name);

    for (let i = 0; i < array.length; i++)
      array[i] = Math.round(array[i] * 1024) / 1024;
  }

  return shape;
}

/**
 * Panes with what `plain` has left out from in front of them painted on: its
 * grey into theirs, and as much less of them to see into or be a mirror.
 */
function painted(
  { shape }: Panes,
  shell: BufferGeometry,
  plain: BufferGeometry | undefined,
  width: number
) {
  const panes = shape.clone();
  const index = panes.index!.array;
  const { dots, share, grey } = leftOut(shell, plain, cornersOf(panes), width);
  const look = panes.getAttribute("look");
  const behind = panes.getAttribute("behind");

  // A pane's triangles are a fan about its first corner.
  for (let t = 0, end = 0; t < dots.length; t = end) {
    let [all, hidden, tone] = [0, 0, 0];

    for (end = t; end < dots.length && index[3 * end] === index[3 * t]; end++) {
      all += dots[end];
      hidden += share[end];
      tone += grey[end];
    }

    if (!hidden) continue;
    const lost = hidden / all;

    for (let i = index[3 * t]; i <= index[3 * end - 1]; i++) {
      const day = 1 - (1 - lost) * (1 - look.getY(i));
      const night = 1 - (1 - lost) * (1 - look.getZ(i));
      const own = look.getX(i) ** 2 * look.getY(i) * (1 - lost);
      const now = Math.min(1, (own + lost * (tone / hidden)) / day);

      look.setXYZ(i, Math.sqrt(now), day, night);
      behind.setW(i, lost);
    }
  }

  return panes;
}

const triangles = (shape?: BufferGeometry) =>
  shape ? (shape.index ?? shape.getAttribute("position")).count / 3 : 0;

/**
 * All there is to draw of a model. `around` is what the city has by it, and
 * `nearby` what other models have.
 */
export function stepsOf(
  { solid, glass, limit }: Model,
  around: Float32Array,
  nearby?: Nearby
): Pieces {
  const { shell, rooms } = withoutRooms(solid, glass, around);
  const panes = glass && panesOf(glass, solid, around, nearby);
  const pieces: Pieces = { open: panes?.open ?? 0 };

  if (rooms) pieces.rooms = slim(rooms.clone());

  if (panes) pieces.panes = rounded(inLine(panes.shape, ALIKE));

  const near = shell && plainer(shell, NEAR);

  if (near && triangles(near) < WORTH * triangles(shell)) {
    pieces.shell = slim(shell.clone());
    pieces.near = slim(near.clone());
  } else if (shell) pieces.near = slim(shell.clone());

  if (panes)
    pieces.nearPanes = rounded(
      inLine(
        pieces.shell ? painted(panes, shell!, near, NEAR) : panes.shape,
        ALIKE
      )
    );

  // Gone before there's any use for the rest.
  if (limit <= 1.2) return pieces;
  const far = near && plainer(near, FAR);

  if (far) pieces.far = slim(far.clone());

  if (glass) {
    const panes = panesOf(glass, solid, around, nearby, GRAIN);
    pieces.farPanes = rounded(
      inLine(shell ? painted(panes, shell, far, FAR) : panes.shape, ALIKE_FAR)
    );
  }

  const distant = far && plainer(far, DISTANT);

  if (distant && triangles(distant) < WORTH * triangles(far))
    pieces.distant = slim(distant.clone());

  return pieces;
}

const recipe = createHash("sha256");

for (const path of RECIPE) recipe.update(readFileSync(path));

/** What a model's steps are known by: itself, and how they're made. */
export function sourceOf({ solid, glass, limit }: Model) {
  const hash = recipe.copy().update(String(limit));

  for (const shape of [solid, glass])
    for (const [name, { array }] of Object.entries(shape?.attributes ?? {}))
      // Not to the last bit, which two computers can differ in.
      hash.update(name).update(Int32Array.from(array, (v) => v * 1024 + 0.25));

  return hash.digest("hex").slice(0, 16);
}

const fileOf = (source: string) => KEPT + source + ".bin";

/** Makes a model's steps, and keeps them. */
export async function keep(
  { source, around, nearby }: Omit<Job, "limit" | "shapes">,
  model: Model
) {
  await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
  const { open, ...pieces } = stepsOf(model, around, nearby);
  const own = fileOf(source);
  await mkdir(KEPT, { recursive: true });
  await writeFile(own + ".part", encodePack(pieces, { open }));
  await rename(own + ".part", own);
}

/** A model's steps, as they were kept. */
export async function kept(source: string): Promise<Pieces> {
  const bytes = brotliDecompressSync(await readFile(fileOf(source)));

  const { ids, geometry, metadata } = readPack<{ open: number }>(
    new Uint8Array(bytes).buffer
  );

  return {
    ...metadata,
    ...Object.fromEntries(ids.map((id) => [id, geometry(id)])),
  };
}

/** A model as it's sent to a worker. */
export interface Job {
  source: string;
  limit: number;
  shapes: (Record<string, { array: Float32Array; size: number }> | undefined)[];
  around: Float32Array;
  nearby?: Nearby;
}

const plain = (shape?: BufferGeometry) =>
  shape &&
  Object.fromEntries(
    Object.entries(shape.attributes).map(([name, { array, itemSize }]) => [
      name,
      { array: Float32Array.from(array), size: itemSize },
    ])
  );

/** And back. */
export function modelIn({ limit, shapes }: Job): Model {
  const [solid, glass] = shapes.map((shape) => {
    if (!shape) return undefined;
    const geometry = new BufferGeometry();

    for (const [name, { array, size }] of Object.entries(shape))
      geometry.setAttribute(name, new BufferAttribute(array, size));

    return geometry;
  });

  return { solid: solid!, glass, limit };
}

/**
 * Has the steps of any models made that haven't been, a few seconds each, on
 * most of the computer's cores.
 */
export async function makeSteps(
  models: {
    id: string;
    source: string;
    model: Model;
    around: () => Promise<Float32Array>;
    nearby: () => Nearby | undefined;
  }[]
) {
  const left = models.filter(({ source }) => !existsSync(fileOf(source)));

  if (!left.length) return;
  console.log("Making", left.length, "models' steps");

  // The biggest first, or one's left going at the end.
  left.sort((a, b) => triangles(b.model.solid) - triangles(a.model.solid));

  const hands = Math.min(
    left.length,
    Math.max(1, Math.min(6, availableParallelism() - 2))
  );

  await Promise.all(
    Array.from({ length: hands }, async () => {
      const worker = new Worker(new URL("./stepsWorker.mjs", import.meta.url));

      try {
        for (let next; (next = left.shift());) {
          const { id, source, model, around, nearby } = next;

          const job: Job = {
            source,
            limit: model.limit,
            shapes: [plain(model.solid), plain(model.glass)],
            around: await around(),
            nearby: nearby(),
          };

          await new Promise<void>((done, failed) => {
            worker.once("message", (error?: string) =>
              error ? failed(Error(id + ": " + error)) : done()
            );
            worker.once("error", failed);
            worker.postMessage(job);
          });
          worker.removeAllListeners("error");
        }
      } finally {
        await worker.terminate();
      }
    })
  );
}
