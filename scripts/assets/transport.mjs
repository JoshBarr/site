import { brotliCompressSync, constants } from "node:zlib";

// These bytes are served with Content-Encoding: br. Only ship packs and
// self-contained small texture streams use internal compression.
export function compressTile(bytes) {
  return brotliCompressSync(bytes, {
    params: { [constants.BROTLI_PARAM_QUALITY]: 9 },
  });
}
