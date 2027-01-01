// Splits a look over the whole region between processes: this machine's cores,
// less a few for whatever else is on, or PARTS of them. Each has a gigabyte or so
// of tiles in hand.
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

/** Neighbouring squares share building tiles, so a part takes this many at once. */
const ROW = 8;

/**
 * Runs `look` over what `list` gives, a part in each process, and `gather` on
 * their answers here. Call it last in `file`, which each process runs.
 */
export async function inParts<Item, Answer>(
  file: string,
  list: () => Item[],
  look: (items: Item[]) => Promise<Answer>,
  gather: (answers: Answer[]) => void | Promise<void>
) {
  const at = process.argv.indexOf("--part");

  if (at > 0) {
    const [part, parts] = process.argv.slice(at + 1, at + 3).map(Number);

    const items = list().filter((_, i) => Math.floor(i / ROW) % parts === part);

    await writeFile(process.argv[at + 3], JSON.stringify(await look(items)));

    return;
  }

  const parts = Math.max(
    1,
    Number(process.env.PARTS) || Math.min(5, availableParallelism() - 3)
  );

  const folder = await mkdtemp(join(tmpdir(), "placement-"));

  try {
    const answers = await Promise.all(
      Array.from({ length: parts }, async (_, part) => {
        const out = join(folder, part + ".json");

        await run(
          "node_modules/.bin/jiti",
          [
            file,
            ...process.argv.slice(2),
            "--part",
            String(part),
            String(parts),
            out,
          ],
          { maxBuffer: 1 << 26 }
        );

        // SAFETY: the process above wrote it, from what `look` answered.
        return JSON.parse(await readFile(out, "utf8")) as Answer;
      })
    );

    await gather(answers);
  } finally {
    await rm(folder, { recursive: true });
  }
}
