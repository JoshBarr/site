// Fetches and decodes building tiles off the main thread (see ./decode.ts).
// Request: TileRequest. Response: TileAnswer, its arrays handed over.

import { answer, type TileRequest } from "./decode";

self.onmessage = async (event: MessageEvent<TileRequest>) => {
  const { message, transfer } = await answer(event.data);

  self.postMessage(message, { transfer });
};
