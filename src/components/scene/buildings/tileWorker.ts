// Fetches and decodes building tiles off the main thread (see ./decode.ts).
// Request: TileRequest or CloseUpRequest. Response: TileAnswer, its arrays handed over.

import { answer, type CloseUpRequest, type TileRequest } from "./decode";

const pages = new Map<string, Promise<ArrayBuffer>>();

self.onmessage = async (event: MessageEvent<TileRequest | CloseUpRequest>) => {
  const { message, transfer } = await answer(event.data, pages);

  self.postMessage(message, { transfer });
};
