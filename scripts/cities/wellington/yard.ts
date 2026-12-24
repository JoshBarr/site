import {
  Box3,
  BoxGeometry,
  Vector3,
  Color,
  InstancedBufferAttribute,
} from "three/webgpu";
import {
  nztmToWorld,
  type TileIndex,
} from "../../../src/components/scene/terrain/manifest";
import { VERTICAL_SCALE } from "../../../src/components/scene/terrain/scale";
import { random } from "../../../src/components/scene/random";
import type { YardBlock } from "../../../src/components/scene/port/terminal";

// ISO boxes, m.
const FORTY = 12.19;
const TWENTY = 6.06;
const WIDTH = 2.44;
const STANDARD = 2.59;
const HIGH_CUBE = 2.9;

/** Straddle carriers need about this between rows; ends nearly touch. */
const ROW_GAP = 1.6;
const END_GAP = 0.6;

/** Share of slots standing empty. */
const EMPTY = 0.2;

/** Share of stacks made of pairs of twenty-footers. */
const TWENTIES = 0.3;

/** Monochrome, like the ships' cargo: light to dark greys. */
const SHADES = [
  "#a6a6a6",
  "#8a8a8a",
  "#6e6e6e",
  "#5a5a5a",
  "#b8b8b8",
  "#d8d8d8",
  "#7c7c7c",
].map((hex) => new Color(hex).r);

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/**
 * Per box: world position of its base centre and yaw (`place`), and
 * length, height, grey and width (`box`).
 */
function stack(index: TileIndex, yard: YardBlock[], wharfBearing: number) {
  const batch = () => ({
    place: new Array<number>(),
    box: new Array<number>(),
  });

  const boxes = batch(),
    stacks = batch(),
    lanesLOD = batch();

  const { place, box } = boxes;
  let seed = 0;
  const next = () => random(seed++);

  // World x/z of a step along the wharf and seaward across it.
  const along = radians(wharfBearing);
  const seaward = radians(wharfBearing - 90);
  const u = [Math.sin(along), -Math.cos(along)];
  const v = [Math.sin(seaward), -Math.cos(seaward)];

  for (const block of yard) {
    const [e, n, ground] = block.site;
    const [cx, cz] = nztmToWorld(index.manifest, e, n);
    const y = ground * VERTICAL_SCALE;

    const lengthwise = block.lie === "along" ? u : v;
    const sideways = block.lie === "along" ? v : u;
    const long = block.lie === "along" ? block.along : block.across;
    const wide = block.lie === "along" ? block.across : block.along;
    // Rotation about +y that lays a box's length (+x) along `lengthwise`.
    const yaw = Math.PI / 2 - (block.lie === "along" ? along : seaward);

    const lanes = Math.max(1, Math.floor((long + END_GAP) / (FORTY + END_GAP)));
    const rows = Math.max(1, Math.floor((wide + ROW_GAP) / (WIDTH + ROW_GAP)));

    for (let lane = 0; lane < lanes; lane++) {
      const a = (lane - (lanes - 1) / 2) * (FORTY + END_GAP);
      const x = cx + lengthwise[0] * a;
      const z = cz + lengthwise[1] * a;

      let shade = 0,
        heightSum = 0,
        occupied = 0;

      for (let row = 0; row < rows; row++) {
        if (next() < EMPTY) continue;

        const tiers = Math.min(
          block.tiers,
          1 + Math.floor(block.tiers * next() ** 0.8)
        );

        const twenties = next() < TWENTIES;
        const b = (row - (rows - 1) / 2) * (WIDTH + ROW_GAP);

        const slots = twenties
          ? [-(TWENTY / 2 + 0.04), TWENTY / 2 + 0.04]
          : [0];

        let top = y;

        for (let tier = 0; tier < tiers; tier++) {
          const height = next() < 0.5 ? HIGH_CUBE : STANDARD;

          for (const offset of slots) {
            // Never quite stacked square.
            const along = a + offset + (next() - 0.5) * 0.2;
            const across = b + (next() - 0.5) * 0.2;
            place.push(
              cx + lengthwise[0] * along + sideways[0] * across,
              top,
              cz + lengthwise[1] * along + sideways[1] * across,
              yaw + radians((next() - 0.5) * 1)
            );
            box.push(
              twenties ? TWENTY : FORTY,
              height,
              SHADES[Math.floor(next() * SHADES.length)],
              WIDTH
            );
          }

          top += height;
        }

        // Match the top box colour and the true height of each occupied
        // slot. Once rows are subpixel, combine them into one lane.
        const tone = box[box.length - 2];
        stacks.place.push(x + sideways[0] * b, y, z + sideways[1] * b, yaw);
        stacks.box.push(FORTY, top - y, tone, WIDTH);
        shade += tone;
        heightSum += top - y;
        occupied++;
      }

      if (occupied) {
        lanesLOD.place.push(x, y, z, yaw);
        lanesLOD.box.push(
          FORTY,
          heightSum / occupied,
          shade / occupied,
          rows * (WIDTH + ROW_GAP) - ROW_GAP
        );
      }
    }
  }

  return { boxes, stacks, lanesLOD };
}

export function yardGeometry(
  index: TileIndex,
  yard: YardBlock[],
  wharfBearing: number
) {
  const { boxes, stacks, lanesLOD } = stack(index, yard, wharfBearing);
  const bounds = new Box3();

  function build({ place, box }: typeof boxes) {
    const geometry = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    geometry.setAttribute(
      "place",
      new InstancedBufferAttribute(new Float32Array(place), 4)
    );
    geometry.setAttribute(
      "box",
      new InstancedBufferAttribute(new Float32Array(box), 4)
    );

    // Union all levels. The last occupied slot might be inset from an
    // edge that a whole lane covers in the distant representation.
    for (let i = 0; i < place.length; i += 4) {
      const radius = Math.hypot(box[i], box[i + 3]) / 2;

      const x = place[i],
        y = place[i + 1],
        z = place[i + 2];

      bounds.min.min(new Vector3(x - radius, y, z - radius));
      bounds.max.max(new Vector3(x + radius, y + box[i + 1], z + radius));
    }

    geometry.boundingBox = bounds;

    return geometry;
  }

  return { fine: build(boxes), base: build(stacks), far: build(lanesLOD) };
}
