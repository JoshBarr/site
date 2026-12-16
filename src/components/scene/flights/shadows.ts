import {
  type BufferGeometry,
  type DirectionalLightShadow,
  InstancedBufferAttribute,
  Matrix4,
  type MeshStandardNodeMaterial,
  type Node,
  Vector3,
} from "three/webgpu";
import { positionLocal, positionWorld, referenceAttribute } from "three/tsl";

import { snap } from "../landmarks/nearShadow";
import { MovingModels } from "../models/moving";
import { send } from "../upload";

function snapped(at: Vector3, { camera, mapSize }: DirectionalLightShadow) {
  at.applyMatrix4(camera.matrixWorldInverse);
  snap(at, (camera.right - camera.left) / mapSize.x);

  return at.applyMatrix4(camera.matrixWorld);
}

// The near map refreshes about every tenth of a second. Even a Dash 8
// moves several wing chords in that time. Read its shadow at the position
// it cast from, keeping the render position and the cloud sample live.
export class FlightShadows {
  private readonly positions = new Map<string, Vector3>();
  private readonly delta = new Vector3();
  private refreshing = false;

  constructor(
    private readonly shadow: DirectionalLightShadow,
    private readonly liveShadow: DirectionalLightShadow
  ) {}

  begin() {
    this.refreshing = this.shadow.needsUpdate;

    if (this.refreshing) this.positions.clear();
  }

  // Aircraft change batches and packed slots as they change LOD and gear.
  // Only follow a shadow if the aircraft actually cast into this map.
  offset(hex: string, position: Vector3, casts: boolean, live = false) {
    if (live)
      return snapped(this.delta.copy(position), this.liveShadow).sub(position);

    if (this.refreshing && casts) {
      // Keep the texel grid fixed on the airframe between refreshes, too.
      // Round across the light only, leaving depth and bias unchanged.
      this.positions.set(hex, snapped(position.clone(), this.shadow));
    }

    const cast = this.positions.get(hex);

    return cast
      ? this.delta.subVectors(cast, position)
      : this.delta.setScalar(0);
  }
}

// The geometry and finish can both be shared. Bind the offset to the
// mesh so each draw reads its own packed instances.
const source: Node = referenceAttribute("userData.shadowOffset", "vec3");

// SAFETY: referenceAttribute loses the node type in three's declarations.
// Each FlightModels mesh binds a three-component instanced attribute.
const offset = source as Node<"vec3">;

// Flight meshes have identity world transforms. In the shadow pass
// positionLocal already includes the instance transform.
const caster = new Matrix4();
const castPosition = positionLocal.add(offset);
const shadowPosition = positionWorld.add(offset);

export class FlightModels extends MovingModels {
  private readonly offsets: InstancedBufferAttribute;

  constructor(
    geometry: BufferGeometry,
    material: MeshStandardNodeMaterial,
    capacity: number
  ) {
    super(geometry, material, capacity, { cast: castPosition });
    this.offsets = new InstancedBufferAttribute(
      new Float32Array(capacity * 3),
      3
    );
    this.mesh.userData.shadowOffset = this.offsets;
    this.mesh.addEventListener("dispose", () => this.offsets.dispose());
    material.receivedShadowPositionNode = shadowPosition;
  }

  addFlight(matrix: Matrix4, delta: Vector3, dynamic = false) {
    // The live draw uses a plain material, so apply the same sub-texel
    // shift to its transform as the receiver uses in the shader.
    if (dynamic) caster.makeTranslation(delta).multiply(matrix);

    if (!super.add(matrix, dynamic, dynamic ? caster : matrix)) return false;
    this.offsets.setXYZ(this.size - 1, delta.x, delta.y, delta.z);

    return true;
  }

  override end(refresh = true) {
    super.end(refresh);
    send(this.offsets, this.size);
  }
}
