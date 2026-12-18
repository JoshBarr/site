import { type RefObject, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  CircleGeometry,
  Float32BufferAttribute,
  Frustum,
  InstancedMesh,
  Matrix4,
  Sphere,
} from "three/webgpu";
import { fleeceGeometry, headGeometry, legGeometry } from "./model";
import { sceneNow } from "../clock";
import { drawnAssets } from "../sceneInfo";
import { VISIBILITY_PRIORITY } from "../frameOrder";
import type { TileIndex } from "../terrain/manifest";
import type { HeightQuery } from "../terrain/Terrain";
import { flocks, gait } from "./flocks";

// The city shadow map covers kilometres. Give nearby sheep a small,
// soft contact shadow on the local tangent plane of the hillside.
function contactGeometry() {
  const g = new CircleGeometry(1, 16)
    .rotateX(-Math.PI / 2)
    .scale(0.83, 1, 0.46);

  const colors = new Float32BufferAttribute(
    new Float32Array(g.attributes.position.count * 4),
    4
  );

  colors.setW(0, 0.54);

  return g.setAttribute("color", colors);
}

export function Sheep({
  index,
  heightAt,
}: {
  index: TileIndex;
  heightAt: RefObject<HeightQuery | null>;
}) {
  const groups = useMemo(() => flocks(index.manifest), [index]);
  const count = groups.reduce((n, g) => n + g.sheep.length, 0);
  const body = useRef<InstancedMesh>(null);
  const head = useRef<InstancedMesh>(null);
  const legs = useRef<InstancedMesh>(null);
  const shadow = useRef<InstancedMesh>(null);
  const contact = useMemo(contactGeometry, []);
  const face = useMemo(headGeometry, []);

  const distant = useRef<InstancedMesh>(null);
  const fleece = useMemo(() => fleeceGeometry(true), []);
  const coarse = useMemo(() => fleeceGeometry(false), []);
  const leg = useMemo(legGeometry, []);

  useEffect(
    () => () => {
      contact.dispose();
      face.dispose();
      fleece.dispose();
      coarse.dispose();
      leg.dispose();
    },
    [face, fleece, leg, contact, coarse]
  );

  const { frustum, bounds, base, pose } = useMemo(
    () => ({
      frustum: new Frustum(),
      bounds: new Sphere(),
      base: new Matrix4(),
      pose: new Matrix4(),
    }),
    []
  );

  useFrame(({ camera }) => {
    const ground = heightAt.current;

    if (
      !distant.current ||
      !body.current ||
      !head.current ||
      !legs.current ||
      !shadow.current
    )
      return;

    if (!ground) {
      drawnAssets.Sheep = 0;
      update(body.current, 0);
      update(distant.current, 0);
      update(head.current, 0);
      update(legs.current, 0);
      update(shadow.current, 0);

      return;
    }

    const eye = camera.position;
    frustum.setFromProjectionMatrix(
      base.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      camera.coordinateSystem,
      camera.reversedDepth
    );
    const time = sceneNow() / 1000;

    let bodies = 0,
      far = 0,
      shadows = 0,
      heads = 0,
      feet = 0;

    for (const group of groups) {
      if ((group.x - eye.x) ** 2 + (group.z - eye.z) ** 2 > 1050 ** 2) continue;
      const elevation = ground(group.x, group.z);

      if (elevation === undefined) continue;
      bounds.center.set(group.x, elevation, group.z);
      bounds.radius = 34;
      const distance = eye.distanceTo(bounds.center);

      if (distance > 1050 || !frustum.intersectsSphere(bounds)) continue;

      for (const animal of group.sheep) {
        const { size, phase, speed } = animal;
        const { x: dx, z: dz, yaw, dip, stride } = gait(time, phase, speed);

        const x = group.x + animal.x + dx,
          z = group.z + animal.z + dz;

        const y = ground(x, z);

        if (y === undefined || y < 1) continue;
        base.makeRotationY(yaw).setPosition(x, y + 0.55 * size, z);

        if (distance < 180) {
          const front =
            ground(x + 0.5 * Math.cos(yaw), z - 0.5 * Math.sin(yaw)) ?? y;

          const side =
            ground(x + 0.5 * Math.sin(yaw), z + 0.5 * Math.cos(yaw)) ?? y;

          pose.copy(base).setPosition(x, y + 0.035, z);
          pose.elements[1] = 2 * (front - y);
          pose.elements[9] = 2 * (side - y);
          shadow.current.setMatrixAt(shadows++, pose);
          base.multiply(pose.makeRotationZ(Math.atan(2 * (front - y))));
        }

        base.multiply(pose.makeScale(size, size, size));

        if (distance < 100) body.current.setMatrixAt(bodies++, base);
        else distant.current.setMatrixAt(far++, base);

        if (distance > 320) continue;
        pose
          .makeRotationZ(0.81 - 1.75 * dip)
          .setPosition(0.305, 0.065, 0)
          .premultiply(base);
        head.current.setMatrixAt(heads++, pose);

        if (distance > 150) continue;

        for (let i = 0; i < 4; i++) {
          const front = i < 2 ? 1 : -1,
            side = i % 2 ? 1 : -1;

          pose
            .makeRotationZ(0.29 * stride * front * side)
            .setPosition(front * 0.31, -0.1, side * 0.156)
            .premultiply(base);
          legs.current.setMatrixAt(feet++, pose);
        }
      }
    }

    drawnAssets.Sheep = bodies + far;
    update(shadow.current, shadows);
    update(body.current, bodies);
    update(distant.current, far);
    update(head.current, heads);
    update(legs.current, feet);
  }, VISIBILITY_PRIORITY);

  return (
    <>
      <instancedMesh
        ref={shadow}
        args={[contact, undefined, count]}
        frustumCulled={false}
      >
        <meshBasicMaterial transparent vertexColors depthWrite={false} />
      </instancedMesh>
      <instancedMesh
        ref={distant}
        args={[coarse, undefined, count]}
        frustumCulled={false}
      >
        <meshLambertMaterial color={0xe7e7e7} />
      </instancedMesh>
      <instancedMesh
        ref={body}
        args={[fleece, undefined, count]}
        frustumCulled={false}
      >
        <meshLambertMaterial color={0xe7e7e7} />
      </instancedMesh>
      <instancedMesh
        ref={head}
        args={[face, undefined, count]}
        frustumCulled={false}
      >
        <meshLambertMaterial vertexColors />
      </instancedMesh>
      <instancedMesh
        ref={legs}
        args={[leg, undefined, count * 4]}
        frustumCulled={false}
      >
        <meshLambertMaterial vertexColors />
      </instancedMesh>
    </>
  );
}

function update(mesh: InstancedMesh, count: number) {
  mesh.visible = count > 0;
  mesh.count = count;

  if (count) {
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0, count * 16);
    mesh.instanceMatrix.needsUpdate = true;
  }
}
