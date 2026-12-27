// The close meshes of every building, on all but two of the machine's cores.
import { once } from "node:events";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker } from "node:worker_threads";
import { closeMesh } from "./close_mesh.mjs";

const BATCH = 200;

/** Meshes in the order of `jobs`, an iterator of [building, bottom, near]. */
export async function closeMeshes(jobs) {
  const meshes = [];

  const next = async () => {
    const batch = [];

    while (batch.length < BATCH) {
      const { value, done } = await jobs.next();

      if (done) break;
      batch.push(value);
    }

    return batch;
  };

  // One caller at a time, or two would share out one batch between them.
  let turn = Promise.resolve();
  let count = 0;

  const take = () =>
    (turn = turn.then(async () => {
      const batch = await next();
      const from = count;
      count += batch.length;

      return { from, batch };
    }));

  const size = Math.max(1, availableParallelism() - 2);

  await Promise.all(
    Array.from({ length: size }, async () => {
      const worker = new Worker(fileURLToPath(import.meta.url));

      try {
        for (;;) {
          const { from, batch } = await take();

          if (!batch.length) return;

          const answer = once(worker, "message");
          worker.postMessage(batch);
          const [made] = await answer;

          for (const [i, mesh] of made.entries()) meshes[from + i] = mesh;
        }
      } finally {
        await worker.terminate();
      }
    })
  );

  return meshes;
}

if (!isMainThread)
  parentPort.on("message", (batch) => {
    parentPort.postMessage(
      batch.map((job) => {
        const mesh = closeMesh(...job);

        return {
          ...mesh,
          positions: Float64Array.from(mesh.positions),
          triangles: Uint32Array.from(mesh.triangles),
        };
      })
    );
  });
