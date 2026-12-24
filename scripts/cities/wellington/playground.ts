import sharp from "sharp";
import {
  BANDS,
  EXTENT,
  PAINT,
  PATCHES,
  type Point,
} from "../../../src/components/scene/playground/layout";

// Same midpoint curves and clipping as the surveyed layout. Rasterise
// once at 20 pixels per metre, including the alpha outside the park.
export function playgroundPaint() {
  const [west, south, east, north] = EXTENT;
  const width = east - west;
  const height = north - south;
  const at = ([e, n]: Point): Point => [e - west, north - n];
  const mid = ([x, y]: Point, [a, b]: Point) => [(x + a) / 2, (y + b) / 2];

  const clip = (id?: number) =>
    id === undefined ? "" : ' clip-path="url(#c' + id + ')"';

  const paths = PATCHES.map(({ outline, sharp }) => {
    const points = outline.map(at);

    if (sharp) return "M" + points.join("L") + "Z";

    return (
      "M" +
      mid(points[points.length - 1], points[0]) +
      points
        .map((p, i) => "Q" + p + " " + mid(p, points[(i + 1) % points.length]))
        .join("") +
      "Z"
    );
  });

  const defs = paths
    .map(
      (path, i) =>
        '<clipPath id="c' + i + '"><path d="' + path + '"/></clipPath>'
    )
    .join("");

  const fills = PATCHES.map(
    ({ paint, within }, i) =>
      '<path fill="' +
      PAINT[paint] +
      '" d="' +
      paths[i] +
      '"' +
      clip(within) +
      "/>"
  ).join("");

  const lines = BANDS.map(
    ({ paint, within, line, width }) =>
      '<path fill="none" stroke="' +
      PAINT[paint] +
      '" stroke-width="' +
      width +
      '" d="M' +
      line.map(at).join("L") +
      '"' +
      clip(within) +
      "/>"
  ).join("");

  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    width * 20 +
    '" height="' +
    height * 20 +
    '" viewBox="0 0 ' +
    width +
    " " +
    height +
    '" stroke-linecap="round" stroke-linejoin="round"><defs>' +
    defs +
    "</defs>" +
    fills +
    lines +
    "</svg>";

  return sharp(Buffer.from(svg)).png().toBuffer();
}
