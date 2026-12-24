import { terrainDetail } from "./detail";

self.onmessage = (event: MessageEvent<{ size: number }>) => {
  const { data, tone } = terrainDetail(event.data.size);
  self.postMessage({ data, tone }, { transfer: [data.buffer, tone.buffer] });
};
