import { compressTile } from "../assets/transport.mjs";
import { TREE_BYTES } from "../../src/components/scene/trees/manifest";

export function packRecords(records: Uint8Array) {
  if (records.length % TREE_BYTES) throw Error("Truncated tree record");
  const count = records.length / TREE_BYTES;
  const bytes = Buffer.allocUnsafe(records.length);

  for (let i = 0; i < count; i++) {
    for (let j = 0; j < TREE_BYTES; j++)
      bytes[j * count + i] = records[i * TREE_BYTES + j];
  }

  return compressTile(bytes);
}
