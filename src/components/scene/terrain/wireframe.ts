import { type PerspectiveCamera, Vector3 } from "three/webgpu";
import { earthDropAt, horizonSlope } from "../farland/air";
import type { FarLandMesh } from "../farland/mesh";
import { VERTICAL_SCALE } from "./scale";
import type { HeightQuery } from "./Terrain";

/**
 * Beyond the height tiles, draw the backdrops’ coarse triangles.
 * Batch them in depth bands so nearby hills cover the more distant ranges
 * without a separate canvas stroke for every triangle.
 */
function horizon(
  ctx: CanvasRenderingContext2D,
  camera: PerspectiveCamera,
  { positions, indices, rootSize }: FarLandMesh
) {
  const { width, height } = ctx.canvas;
  const point = new Vector3();
  const projected = new Float32Array(positions.length);
  const bands: Path2D[] = [];

  for (let i = 0; i < positions.length; i += 3) {
    point.fromArray(positions, i);
    // The live mesh runs below the water along the coast.
    point.y =
      Math.max(0, point.y) * VERTICAL_SCALE -
      earthDropAt(point.x, point.z, camera.position, rootSize);
    point.applyMatrix4(camera.matrixWorldInverse);
    projected[i + 2] = -point.z;
    point.applyMatrix4(camera.projectionMatrix);
    projected[i] = ((point.x + 1) * width) / 2;
    projected[i + 1] = ((1 - point.y) * height) / 2;
  }

  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3;
    const b = indices[i + 1] * 3;
    const c = indices[i + 2] * 3;

    const depth = Math.min(
      projected[a + 2],
      projected[b + 2],
      projected[c + 2]
    );

    if (depth < camera.near) continue;

    const ax = projected[a],
      ay = projected[a + 1];

    const bx = projected[b],
      by = projected[b + 1];

    const cx = projected[c],
      cy = projected[c + 1];

    if (
      Math.max(ax, bx, cx) < 0 ||
      Math.min(ax, bx, cx) > width ||
      Math.max(ay, by, cy) < 0 ||
      Math.min(ay, by, cy) > height
    )
      continue;

    // Front faces have negative signed area in canvas coordinates.
    if ((bx - ax) * (cy - ay) >= (by - ay) * (cx - ax)) continue;

    const band = Math.floor(depth / 18000);
    const path = (bands[band] ??= new Path2D());
    path.moveTo(ax, ay);
    path.lineTo(bx, by);
    path.lineTo(cx, cy);
    path.closePath();
  }

  return bands.filter(Boolean).reverse();
}

/**
 * A hidden-line drawing of the opening view, from the height tiles already
 * in memory. Rows run across the view, far to near. Each ridge paints out
 * the grid behind it before we join it to the previous one. Yield the
 * fraction drawn so the frame can stop here and resume at the next row.
 */
export function* drawWireframe(
  ctx: CanvasRenderingContext2D,
  camera: PerspectiveCamera,
  heightAt: HeightQuery,
  farLand?: FarLandMesh[] | null
) {
  const { width, height } = ctx.canvas;
  const eye = camera.position;
  const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const forward = new Vector3(right.z, 0, -right.x);
  const down = camera.matrixWorld.elements[9];
  const ahead = camera.matrixWorld.elements[5];
  const focal = (height * camera.projectionMatrix.elements[5]) / 2;
  const point = new Vector3();

  // At the horizon a few pixels span kilometres. Space the rows more
  // closely there to keep the skyline, and let them fan out towards us.
  const spacing = Math.max(9, width / 146);
  const columns = Math.ceil(width / spacing / 2) + 2;
  const lastX = new Float32Array(columns * 2 + 1);
  const lastY = new Float32Array(lastX.length);
  const altitude = Math.max(eye.y, 1);
  const far = Math.max(18000, altitude * 2);
  const near = Math.max(1, altitude - (heightAt(eye.x, eye.z) ?? 0));
  const bottom = height / (2 * focal);

  const end =
    (near * (ahead - bottom * down)) / Math.max(0.01, down + bottom * ahead);

  const farDepth = far * ahead + altitude * down;
  const nearDepth = end * ahead + altitude * down;

  ctx.fillStyle = "#141414";
  ctx.fillRect(0, 0, width, height);
  ctx.lineWidth = Math.max(0.8, spacing / 14);
  ctx.lineJoin = "round";

  // Carry the first row's sea grid out to the horizon. Draw it behind
  // the ranges so their filled triangles cut it off at the coast.
  const slope = horizonSlope(altitude);

  const top = Math.max(
    0,
    height / 2 + (focal * (slope * ahead - down)) / (ahead + slope * down)
  );

  const edge = Math.min(
    height,
    height / 2 + (focal * (altitude * ahead - far * down)) / farDepth
  );

  if (top < edge) {
    const strait = new Path2D();
    const lines = Math.ceil((edge - top) / (spacing * 0.4));

    for (let i = 0; i < lines; i++) {
      const y = top + ((edge - top) * i) / lines;
      strait.moveTo(0, y);
      strait.lineTo(width, y);
    }

    // Continue the foreground columns' perspective across the strait.
    const pitch =
      spacing * Math.max(0.5, 1 - (edge - top) / Math.max(1, height - edge));

    const count = Math.ceil(width / (2 * pitch));

    for (let i = -count; i <= count; i++) {
      strait.moveTo(width / 2 + i * pitch, top);
      strait.lineTo(width / 2 + i * spacing, edge);
    }

    ctx.strokeStyle = "rgba(209, 224, 221, 0.07)";
    ctx.stroke(strait);
  }

  const bands = farLand?.flatMap((land) => horizon(ctx, camera, land)) ?? [];
  const share = bands.length ? 0.2 : 0;

  for (const [i, band] of bands.entries()) {
    // Keep the ranges between the strait and Wellington's faintest
    // ridgelines, however many depth bands are in view.
    const opacity = 0.09 + 0.03 * ((i + 1) / bands.length);
    ctx.fill(band);
    ctx.strokeStyle = `rgba(209, 224, 221, ${opacity})`;
    ctx.stroke(band);
    yield (share * i) / bands.length;
  }

  const rows = 84;

  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const screen = t ** 1.8;

    const fraction =
      (screen * farDepth) / (screen * farDepth + (1 - screen) * nearDepth);

    const distance = far + (end - far) * fraction;
    const depth = distance * ahead + altitude * down;
    const step = (spacing * depth * (1 + 1.7 * t * t)) / focal;
    const ridge = new Path2D();
    const grid = new Path2D();
    const sea = new Path2D();
    const land = new Path2D();
    let wasLand = false;

    for (let i = 0; i < lastX.length; i++) {
      const offset = (i - columns) * step;
      const x = eye.x + forward.x * distance + right.x * offset;
      const z = eye.z + forward.z * distance + right.z * offset;
      const h = heightAt(x, z) ?? 0;
      point.set(x, h, z).project(camera);

      const u = ((point.x + 1) * width) / 2;
      const v = ((1 - point.y) * height) / 2;
      ridge.lineTo(u, v);

      if (h > 0 && wasLand) land.lineTo(u, v);
      else land.moveTo(u, v);
      wasLand = h > 0;

      if (row) {
        const column = h > 0 ? grid : sea;
        column.moveTo(u, v);
        column.lineTo(lastX[i], lastY[i]);
      }

      lastX[i] = u;
      lastY[i] = v;
    }

    const face = new Path2D(ridge);
    face.lineTo(width, height);
    face.lineTo(0, height);
    ctx.fill(face);
    ctx.strokeStyle = `rgba(209, 224, 221, ${0.07 + t * 0.055})`;
    ctx.stroke(ridge);
    ctx.stroke(sea);
    ctx.strokeStyle = `rgba(209, 224, 221, ${0.13 + t * 0.52})`;
    ctx.stroke(land);
    ctx.strokeStyle = `rgba(209, 224, 221, ${0.09 + t * 0.39})`;
    ctx.stroke(grid);
    yield share + (1 - share) * t;
  }
}
