import { Matrix4, type TypedArray, Vector3 } from "three/webgpu";

/** Local root, horizontal and vertical scales, Y rotation and linear tint. */
export interface PlantPose {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  turn: number;
  tone: number;
}

const matrix = new Matrix4();
const scale = new Vector3();

export function writeMeshPose(
  p: PlantPose,
  i: number,
  matrices: TypedArray,
  colours: TypedArray
) {
  matrix.makeRotationY(p.turn);
  matrix.scale(scale.set(p.width, p.height, p.width));
  matrix.setPosition(p.x, p.y, p.z);
  matrix.toArray(matrices, i * 16);
  colours[i * 3] = colours[i * 3 + 1] = colours[i * 3 + 2] = p.tone;
}

export function writeCardPose(
  p: PlantPose,
  i: number,
  sites: TypedArray,
  shapes: TypedArray
) {
  const offset = i * 4;
  sites[offset] = p.x;
  sites[offset + 1] = p.y;
  sites[offset + 2] = p.z;
  sites[offset + 3] = p.width;
  // Octahedral cards rotate in the x,z plane, opposite to makeRotationY.
  shapes[offset] = p.height;
  shapes[offset + 1] = Math.cos(p.turn);
  shapes[offset + 2] = -Math.sin(p.turn);
  shapes[offset + 3] = p.tone;
}
