import { preparePark, type ParkInput } from "./prepare";

self.onmessage = async ({ data }: MessageEvent<ParkInput>) => {
  try {
    const park = await preparePark(data);
    const transfer: Transferable[] = [];

    if (park.image && "close" in park.image) transfer.push(park.image);

    for (const mesh of [park.paving, park.recreation]) {
      if (!mesh) continue;

      for (const { array } of mesh.attributes) {
        if (array.buffer instanceof ArrayBuffer) transfer.push(array.buffer);
      }

      if (mesh.index?.buffer instanceof ArrayBuffer)
        transfer.push(mesh.index.buffer);
    }

    self.postMessage(park, { transfer });
  } catch (error) {
    console.warn("Park worker", error);
    self.postMessage(null);
  }
};
