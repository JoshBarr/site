import type { NextApiRequest, NextApiResponse } from "next";
import sharp from "sharp";
import { readdir } from "node:fs/promises";

// Read one local reference at a time, without bundling photos in the page.
export default async function reference(
  req: NextApiRequest,
  res: NextApiResponse
) {
  const { file } = req.query;

  if (
    process.env.NODE_ENV !== "development" ||
    !file ||
    Array.isArray(file) ||
    !/(?:\.jpe?g|\.webp|\.png)$/i.test(file) ||
    !(await readdir("plans/vehicles").catch((): string[] => [])).includes(file)
  ) {
    return res.status(404).end();
  }

  const photo = await sharp("plans/vehicles/" + file)
    .resize(900, 600, { fit: "inside", withoutEnlargement: true })
    .jpeg()
    .toBuffer();

  res.setHeader("Content-Type", "image/jpeg");
  res.send(photo);
}
