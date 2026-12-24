import { MeshoptSimplifier } from "meshoptimizer";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { BufferAttribute, type BufferGeometry } from "three/webgpu";

// Weld identical corners only. Keep discontinuities in tint, normals, UVs
// and glazing, and constrain simplification error in real metres.
export function reduced(shape: BufferGeometry, error: number, ratio = 0.01) {
  const source = mergeVertices(shape, 1e-6);
  const position = source.getAttribute("position").array;

  if (!(position instanceof Float32Array))
    throw Error("Expected float positions");
  const indices = Uint32Array.from(source.index!.array);

  const [next] = MeshoptSimplifier.simplify(
    indices,
    position,
    3,
    Math.floor((indices.length * ratio) / 3) * 3,
    error,
    ["ErrorAbsolute", "Prune"]
  );

  if (!next.length) throw Error("Empty detail mesh");
  source.setIndex(new BufferAttribute(next, 1));

  return mergeVertices(source, 1e-6);
}

// Crane sections are closed boxes. At distance omit the small end
// caps of thin members while retaining every tie and its width attribute.
export function steelLOD(shape: BufferGeometry) {
  const indices = shape.index!.array;
  const width = shape.getAttribute("thickness");
  const keep: number[] = [];

  for (let i = 0; i < indices.length; i += 36) {
    const start = width.getX(indices[i]) < 2 ? 12 : 0;

    for (let j = start; j < 36; j++) keep.push(indices[i + j]);
  }

  return shape.clone().setIndex(keep);
}
