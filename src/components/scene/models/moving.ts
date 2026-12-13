import {
  type BufferGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  type Matrix4,
  MeshBasicNodeMaterial,
  type MeshStandardNodeMaterial,
  type Node,
} from "three/webgpu";
import { positionLocal, referenceAttribute, select, vec3 } from "three/tsl";
import {
  LIVE_SHADOW_LAYER,
  LIVE_SHADOWS,
  NEAR_SHADOW_LAYER,
  nearShadowLight,
} from "../environment";
import { send } from "../upload";
import { NearModels } from "./lod";

/** A shadow-only draw of a small subset, reusing the model's vertices. */
export function liveInstances(geometry: BufferGeometry, capacity: number) {
  const material = new MeshBasicNodeMaterial();
  const mesh = new InstancedMesh(geometry, material, capacity);
  mesh.name = "live vehicles";
  mesh.layers.set(LIVE_SHADOW_LAYER);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.addEventListener("dispose", () => material.dispose());

  return mesh;
}

// The cached draw must drop precisely the instances in the live draw.
const mask: Node = referenceAttribute("userData.inLiveMap", "float");

// SAFETY: MovingModels binds a single float per instance on every caster.
const live = (mask as Node<"float">).greaterThan(0.5);

export class MovingModels extends NearModels {
  private readonly mask?: InstancedBufferAttribute;
  private moving?: InstancedMesh;

  constructor(
    geometry: BufferGeometry,
    material: MeshStandardNodeMaterial,
    capacity: number,
    {
      cast = positionLocal,
      enabled = LIVE_SHADOWS,
    }: { cast?: Node<"vec3">; enabled?: boolean } = {}
  ) {
    super(geometry, material, capacity);

    if (!enabled) {
      if (cast !== positionLocal) material.castShadowPositionNode = cast;

      return;
    }

    this.mask = new InstancedBufferAttribute(new Float32Array(capacity), 1);
    this.mesh.userData.inLiveMap = this.mask;
    material.castShadowPositionNode = select(live, vec3(0), cast);
    this.mesh.addEventListener("dispose", () => {
      this.mask?.dispose();
      this.moving?.dispose();
    });
  }

  override begin() {
    super.begin();

    if (this.moving) this.moving.count = 0;
  }

  override add(matrix: Matrix4, dynamic = false, caster = matrix) {
    if (!super.add(matrix)) return false;

    if (this.mask && this.mesh.castShadow) {
      this.mask.setX(this.size - 1, Number(dynamic));

      if (dynamic) {
        if (!this.moving) {
          this.moving = liveInstances(this.mesh.geometry, this.capacity);
          this.mesh.add(this.moving);
        }

        this.moving.setMatrixAt(this.moving.count++, caster);
      }
    }

    return true;
  }

  override end() {
    super.end();

    if (
      this.mask &&
      this.mesh.castShadow &&
      nearShadowLight.shadow.needsUpdate
    ) {
      // A followed aircraft is often the only one in its batch.
      if (this.moving?.count === this.size)
        this.mesh.layers.disable(NEAR_SHADOW_LAYER);
      else {
        this.mesh.layers.enable(NEAR_SHADOW_LAYER);
        send(this.mask, this.size);
      }
    }

    if (this.moving) {
      this.moving.visible = this.moving.count > 0;
      send(this.moving.instanceMatrix, this.moving.count);
    }
  }
}
