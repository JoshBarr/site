import {
  DataArrayTexture,
  type Node,
  RGIntegerFormat,
  UnsignedIntType,
} from "three/webgpu";
import {
  Break,
  Fn,
  If,
  Loop,
  dot,
  float,
  int,
  ivec2,
  textureLoad,
  select,
  uint,
  uvec2,
  vec2,
  vec4,
} from "three/tsl";
import { RangePool } from "../multiDraw";
import type { BuildingData } from "./decode";
import { CELL_HEIGHT, type PackedLayout } from "./windowLayout";

const WIDTH = 256;
const HEIGHT = 64;
const LAYER = WIDTH * HEIGHT;
export const WALL = 224;

// One header per wall followed by its WIN1 rectangles, one RG32UI texel
// each. Only changed layers upload. Texture addresses are transient and
// must never be used as window IDs.
export class WindowAtlas {
  readonly map: DataArrayTexture;
  private readonly free: RangePool;
  private readonly words: Uint16Array;

  constructor(layers: number) {
    const size = layers * LAYER;
    this.free = new RangePool(size);
    this.words = new Uint16Array(size * 4);

    const map = new DataArrayTexture(
      new Uint32Array(this.words.buffer),
      WIDTH,
      HEIGHT,
      layers
    );

    map.format = RGIntegerFormat;
    map.type = UnsignedIntType;
    this.map = map;
  }

  /**
   * A tile's walls, their corners told where each one's openings are: `extra`
   * is written to, for the walls mapWalls() has given corners of their own.
   * Nothing, and nothing written, if there's no room.
   */
  add(
    { extra }: Pick<BuildingData, "extra">,
    { walls, boxes, starts, ends, packed }: PackedLayout
  ) {
    const size = packed.texels.length / 4;
    const base = this.free.allocate(size);

    if (base === null) return;

    this.words.set(packed.texels, base * 4);

    // Where the walls' own corners start.
    const own = extra.length / 4 - 4 * starts.length;

    for (let i = 0; i < starts.length; i++) {
      const first = walls[6 * i];

      // One with no triangles left to it.
      if (first < own) continue;
      const address = base + packed.offsets[i];

      // ends.x is the horizontal fraction, ends.yw weight the sloping
      // top corners and ends.z holds the low 13 address bits.
      const high = address >>> 13;

      const profile =
        (extra[first * 4 + 3] & 768) |
        ((high >>> 3) << 10) |
        (WALL + (high & 7));

      for (let k = 0; k < 4; k++) {
        const corner = k === 0 ? 2 : k === 1 ? 5 : k - 2;
        extra[4 * (first + k) + 2] = ((address & 8191) << 3) | corner;
        extra[4 * (first + k) + 3] = profile;
      }
    }

    for (let i = Math.floor(base / LAYER); i * LAYER < base + size; i++)
      this.map.addLayerUpdate(i);
    this.map.needsUpdate = true;

    return {
      layout: { walls, boxes, starts, ends, painted: true },
      bytes: walls.byteLength + boxes.byteLength + starts.byteLength,
      release: () => this.free.release(base, size),
    };
  }
}

function load(map: DataArrayTexture, address) {
  const pixel = ivec2(address.mod(WIDTH), address.div(WIDTH).mod(HEIGHT));

  return uvec2(textureLoad(map, pixel).depth(address.div(LAYER)).xy).toVar();
}

// Read a pair of packed words as four exact integers, also on WebGL.
function read(map: DataArrayTexture, address) {
  const packed = load(map, address);

  return vec4(
    float(packed.x.bitAnd(uint(65535))),
    float(packed.x.shiftRight(uint(16))),
    float(packed.y.bitAnd(uint(65535))),
    float(packed.y.shiftRight(uint(16)))
  );
}

/**
 * The opening at a point of a mapped wall: the place in it, its number, and
 * its kind from 208. Off them all, its kind's 0 and there's what is at the
 * wall's ends (wallEnds.ts), then where it is along the wall, from 0 to 1. `wanted`, if given, is asked of a window's
 * number before its box is read, and those it's false for aren't there.
 */
export function wallOpening(
  map: DataArrayTexture,
  enabled,
  profile,
  ends,
  wanted?: (pane) => Node<"bool">
) {
  return Fn(() => {
    const result = vec4(0).toVar();
    If(enabled, () => {
      const high = profile.div(1024).floor().mul(8).add(profile.mod(8));
      const address = int(high.mul(8192).add(ends.z.round())).toVar();
      const wall = read(map, address).toVar();
      const point = vec2(ends.x.mul(65535), dot(ends.yw, wall.yz)).toVar();
      const count = int(wall.x.mod(256)).toVar();
      const cols = int(wall.x.div(256)).toVar();
      const indexed = cols.greaterThan(0);
      const candidates = uint(0).toVar();
      If(indexed, () => {
        const x = int(ends.x.mul(float(cols)).clamp(0, float(cols).sub(1)));
        const y = int(point.y.max(0).div(CELL_HEIGHT));
        const cell = y.mul(cols).add(x).toVar();
        const pair = load(map, address.add(1).add(count).add(cell.div(2)));
        candidates.assign(select(cell.mod(2).equal(0), pair.x, pair.y));
      });
      Loop(
        { start: 0, end: select(indexed, int(4), count), type: "int" },
        ({ i }) => {
          const id = select(
            indexed,
            int(candidates.bitAnd(uint(255))),
            i.add(1)
          ).toVar();

          If(id.equal(0), () => {
            Break();
          });
          candidates.assign(candidates.shiftRight(uint(8)));
          const pane = wall.w.add(float(id)).sub(1).mod(8192).toVar();

          const look = () => {
            const box = read(map, address.add(id)).toVar();
            const low = vec2(box.x, box.z.mod(8192));
            const high = vec2(box.y, box.w.mod(8192));
            If(
              point
                .greaterThanEqual(low)
                .all()
                .and(point.lessThanEqual(high).all()),
              () => {
                const mode = box.z
                  .div(8192)
                  .floor()
                  .add(box.w.div(8192).floor().mul(4));

                result.assign(
                  vec4(point.sub(low).div(high.sub(low)), pane, mode.add(208))
                );
                Break();
              }
            );
          };

          if (wanted) If(wanted(pane), look);
          else look();
        }
      );
      If(result.w.equal(0), () => {
        result.x.assign(wall.w.div(8192).floor());
        result.y.assign(ends.x);
      });
    });

    return result;
  })();
}
