import type {
  BufferGeometry,
  InstancedMesh,
  Material,
  Object3D,
  SkinnedMesh,
} from "three/webgpu";

// Which shaders three has to build for what's in the scene, so they can be
// built before a frame needs them (./pipelines.ts).

/** Attributes past this, with an instance's own, and three can't share a build. */
const SHARED_ATTRIBUTES = 7;

/** Something three draws: a mesh, or lines, points or a sprite. */
export type Drawn = Object3D & {
  geometry: BufferGeometry;
  material: Material | Material[];
};

/** Whether three could build for it: a hidden mesh still to be filled, it can't. */
export function drawable(object: Object3D): object is Drawn {
  // SAFETY: only what three draws has one.
  const { geometry } = object as Partial<Drawn>;

  return (
    !!geometry &&
    (object.visible || Object.keys(geometry.attributes).length > 0)
  );
}

/** Whether three builds a shader for this object that no other can use. */
function hasOwnShader(object: Drawn) {
  // SAFETY: only read, and only if they're there.
  const { isInstancedMesh, count } = object as Partial<InstancedMesh>;

  return isInstancedMesh
    ? Object.keys(object.geometry.attributes).length > SHARED_ATTRIBUTES
    : (count ?? 1) > 1;
}

/**
 * What three keys a material's shader by, near enough: one built is all
 * built. After RenderObject.getCacheKey() and NodeBuilder.objectSpecific.
 */
function shaderOf(object: Drawn, material: Material) {
  // SAFETY: only read, and only if they're there.
  const mesh = object as Partial<InstancedMesh & SkinnedMesh>;

  return [
    material.version,
    mesh.isInstancedMesh === true,
    !!mesh.instanceColor,
    mesh.isSkinnedMesh === true,
    object.receiveShadow,
    hasOwnShader(object) && object.uuid,
    ...Object.entries(object.geometry.attributes)
      .map(
        ([name, { array, itemSize, normalized }]) =>
          name + array.constructor.name + itemSize + normalized
      )
      .sort(),
  ].join();
}

/** What an object had when it was last looked at. */
interface Look {
  geometry: BufferGeometry;
  material: Material | Material[];
  version: number;
  receiveShadow: boolean;
  colored: boolean;
}

const NONE: Material[] = [];

/** The shaders that have been built, or are about to be. */
export class BuiltShaders {
  private readonly built = new WeakMap<Material, Set<string>>();
  private readonly looks = new WeakMap<Object3D, Look>();

  /**
   * Those of an object's materials whose shaders for it haven't been built.
   * From here on they count as if they had.
   */
  missing(object: Drawn) {
    const { geometry, material, receiveShadow } = object;
    const materials = Array.isArray(material) ? material : [material];
    let version = 0;
    let shown = true;

    for (const each of materials) {
      version += each.version;
      shown &&= each.visible;
    }

    // SAFETY: only read, and only if it's there.
    const colored = !!(object as Partial<InstancedMesh>).instanceColor;
    const last = this.looks.get(object);

    // Thousands of objects are looked at every second, and few have changed.
    if (
      last?.geometry === geometry &&
      last.material === material &&
      last.version === version &&
      last.receiveShadow === receiveShadow &&
      last.colored === colored
    )
      return NONE;

    // One that's to be shown or filled later has to be looked at again.
    if (shown && Object.keys(geometry.attributes).length)
      this.looks.set(object, {
        geometry,
        material,
        version,
        receiveShadow,
        colored,
      });

    return materials.filter((each) => {
      if (!each.visible) return false;
      const key = shaderOf(object, each);
      const keys = this.built.get(each) ?? new Set();

      if (keys.has(key)) return false;
      this.built.set(each, keys.add(key));

      return true;
    });
  }
}
