import { inflate } from "../assets/gzip";
import { longGrass } from "./cover";

/** A missing park survey still leaves the hills. */
self.onmessage = async ({
  data,
}: MessageEvent<{ cover: string; turf: string }>) => {
  const [response, turf] = await Promise.all([
    fetch(data.cover),
    fetch(data.turf)
      .then(inflate)
      .catch(() => new ArrayBuffer(0)),
  ]);

  const image = await createImageBitmap(await response.blob(), {
    colorSpaceConversion: "none",
  });

  const { width, height } = image;
  const context = new OffscreenCanvas(width, height).getContext("2d")!;
  context.drawImage(image, 0, 0);

  const cover = longGrass(
    context.getImageData(0, 0, width, height).data,
    width
  );

  self.postMessage(
    { cover, width, height, turf: new Uint8Array(turf) },
    { transfer: [cover.buffer, turf] }
  );
};
