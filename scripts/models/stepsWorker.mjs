// Makes the steps of the models it's sent, one at a time (./steps.ts).
import { parentPort } from "node:worker_threads";
import { createJiti } from "jiti";

const { keep, modelIn } = await createJiti(import.meta.url).import(
  "./steps.ts"
);

parentPort.on("message", async (job) => {
  try {
    await keep(job, modelIn(job));
    parentPort.postMessage(undefined);
  } catch (error) {
    parentPort.postMessage(String(error?.stack ?? error));
  }
});
