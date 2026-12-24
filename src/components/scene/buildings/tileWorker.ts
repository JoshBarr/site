// Fetches and decodes building tiles off the main thread (see ./decode.ts).
// Request: TileRequest. Response: TileAnswer, its arrays handed over.

import { answer, type TileRequest } from "./decode";

const pages = new Map<string, Promise<ArrayBuffer>>();

self.onmessage = async (event: MessageEvent<TileRequest>) => {
  const { message, transfer } = await answer(event.data, pages);

  self.postMessage(message, { transfer });
};
