import { expandEdges, type EdgeRequest } from "./streetEdges";

self.onmessage = ({ data }: MessageEvent<EdgeRequest>) => {
  try {
    const result = expandEdges(...data);
    self.postMessage(result, {
      transfer: Object.values(result).map((array) => array.buffer),
    });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
