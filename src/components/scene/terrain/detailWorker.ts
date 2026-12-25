import { terrainDetail } from "./detail";
import { grassDetail } from "./grassDetail";

self.onmessage = (event: MessageEvent<{ size: number; grass: number }>) => {
  const { data, tone } = terrainDetail(event.data.size);
  const sward = grassDetail(event.data.grass);
  self.postMessage(
    { data, tone, sward },
    { transfer: [data.buffer, tone.buffer, sward.buffer] }
  );
};
