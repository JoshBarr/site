import { CubeTexture, DataTexture } from "three/webgpu";

// One monochrome room per channel. A single filtered cube sample gets
// two homes (RG) and two offices (BA), including their walls and ceiling.
// Coordinates on each face run from the top left, in texels.
const SIZE = 64;

function roomFace(face: number) {
  const pixels = new Uint8Array(SIZE * SIZE * 4);

  const ceiling = face === 2;
  const floor = face === 3;
  const back = face === 4;

  // The four rooms share their base shading. Only office ceiling tiles
  // differ before the furniture and lights go in.
  for (let y = 0; y < SIZE; y++) {
    const value = floor ? 54 : ceiling ? 176 : 168 - y * 1.55;

    for (let x = 0; x < SIZE; x++) {
      const edge = Math.min(x, SIZE - 1 - x, y, SIZE - 1 - y);
      const shade = Math.min(1, 0.55 + edge * 0.06);
      const i = 4 * (y * SIZE + x);
      const tile = ceiling && (x % 16 === 0 || y % 16 === 0);
      pixels[i] = pixels[i + 1] = value * shade;
      pixels[i + 2] = pixels[i + 3] = tile ? 100 * shade : pixels[i];
    }
  }

  for (let room = 0; room < 4; room++) {
    const office = room >= 2;
    const alternate = room % 2;

    const rect = (
      x: number,
      y: number,
      w: number,
      h: number,
      light: number
    ) => {
      for (let j = y; j < y + h; j++)
        for (let i = x; i < x + w; i++)
          pixels[4 * (j * SIZE + i) + room] = light;
    };

    if (ceiling) {
      if (office) {
        rect(9, 19, 6, 26, 255);
        rect(49, 19, 6, 26, 255);
      } else rect(26, 27, 12, 10, 255);
    } else if (!floor) {
      rect(0, 2, SIZE, 1, 156);
      rect(0, 60, SIZE, 2, 34);

      if (face === alternate) {
        // Bookcase with uneven rows of spines and gaps.
        rect(8, 10, 45, 52, 24);

        for (let y = 20; y <= 60; y += 10) {
          rect(9, y, 43, 1, 87);

          for (let x = 10; x < 50; x += 3) {
            const height = 4 + ((x + y / 10) % 5);
            rect(x, y - height, 2, height, 40 + ((x * 7 + y) % 89));
          }
        }
      } else if (back && office && alternate) {
        // Meeting room with a recessed display and high-backed chairs.
        rect(14, 12, 36, 21, 18);
        rect(15, 13, 34, 19, 43);
        rect(5, 43, 54, 3, 30);

        for (const x of [9, 27, 45]) {
          rect(x, 38, 10, 13, 19);
          rect(x + 4, 51, 2, 10, 19);
        }
      } else if (back && office) {
        // Partition, desks and monitors in silhouette.
        rect(5, 13, 32, 17, 65);
        rect(6, 14, 30, 15, 174);
        rect(1, 44, 62, 18, 57);
        rect(1, 43, 62, 2, 25);

        for (const x of [7, 36]) {
          rect(x, 30, 17, 10, 16);
          rect(x + 7, 40, 3, 4, 16);
        }
      } else if (back) {
        // Framed print, sofa and reading lamp.
        const x = alternate ? 11 : 29;
        rect(x, 13, 24, 19, 24);
        rect(x + 1, 14, 22, 17, 187);
        rect(x + 4, 17, 16, 11, 102);
        rect(x + 4, 22, 16, 6, 48);
        rect(x + 13, 18, 3, 3, 211);
        rect(x - 7, 41, 39, 19, 34);
        rect(x - 6, 42, 18, 9, 55);
        rect(x + 13, 42, 18, 9, 53);
        const lamp = alternate ? 51 : 12;
        rect(lamp, 32, 1, 29, 23);
        rect(lamp - 5, 26, 11, 8, 250);
        rect(lamp - 6, 32, 13, 3, 255);
      } else {
        rect(21, 11, 21, 51, 37);
        rect(23, 13, 17, 49, alternate ? 82 : 16);
        rect(24, 37, 3, 1, 146);
      }
    }
  }

  return new DataTexture(pixels, SIZE, SIZE);
}

export function roomMap() {
  const cube = new CubeTexture([0, 1, 2, 3, 4, 5].map(roomFace));
  cube.needsUpdate = true;

  return cube;
}
