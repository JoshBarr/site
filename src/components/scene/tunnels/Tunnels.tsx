import { wallIndex } from "../air/lightOcclusion";
import { localLightsFor, spill } from "../air/localLights";
import {
  PROJECTION_PRIORITY,
  VIEW_PRIORITY,
  VISIBILITY_PRIORITY,
} from "../frameOrder";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  Frustum,
  MeshStandardNodeMaterial,
  Vector3,
} from "three/webgpu";
import { Fn, If, attribute, select, vec3 } from "three/tsl";
import { GeometryPool, viewFrustum } from "../geometryPool";
import { canMultiDraw } from "../multiDraw";
import { useRenderer } from "../renderer";
import { precompileHidden } from "../pipelines";
import { switchedOff } from "../stats";
import type { Models } from "../assets/modelPack";
import { PreparedModels } from "../assets/PreparedModels";
import { roadColor } from "../traffic/markings";
import { Bore, TUNNELS_URL, underground } from "./bores";
import { LAMP, MOUTH, ROAD } from "./geometry";
import { FROM_OUTSIDE, lamplight, lit, mouthLight } from "./inside";
import { portalCuts } from "./portals";
import { createCutaway, cutaway, cutRadius, LINING_ORDER } from "./reveal";

/**
 * Portals are drawn this near the camera, m: beyond, a headwall's under a
 * pixel or two, and would only glint.
 */
const PORTAL_RANGE = 9000;

/** The lamps themselves, as many times a white wall under them. */
const LAMP_GLOW = 5;

/** What's left of the ground over a lining, at the middle of the cut. */
const GROUND_LEFT = 0.1;

const cameraPosition = new Vector3();
const frustum = new Frustum();

// The cutaway blends the lining over the hill. Through an open portal
// the same floor, arch and lamps are solid and write depth normally.
function createLiningMaterial(throughGround = true) {
  const material = new MeshBasicNodeMaterial({ transparent: throughGround });
  const part = attribute<"float">("part", "float");
  const mark = attribute<"vec4">("mark", "vec4");
  const tone = attribute<"vec3">("color", "vec3");

  const isPart = (p: number) =>
    part.greaterThan(p - 0.5).and(part.lessThan(p + 0.5));

  material.colorNode = Fn(() => {
    // Kept, so a road's wear is worked out once for both its uses.
    const surface = vec3(tone).toVar();

    If(isPart(ROAD), () => {
      surface.assign(roadColor(mark));
    });

    const own = surface.mul(lamplight(mark.y)).mul(lit);

    return throughGround
      ? select(isPart(LAMP), tone.mul(LAMP_GLOW).mul(lit), own)
      : select(
          isPart(LAMP),
          vec3(1.3),
          own.mul(FROM_OUTSIDE).add(spill(surface))
        );
  })();

  if (!throughGround) return material;

  material.opacityNode = cutaway().mul(1 - GROUND_LEFT);

  return material;
}

function createPortalMaterial() {
  const material = new MeshStandardNodeMaterial({ roughness: 0.9 });

  const mouth = attribute<"float">("part", "float").greaterThan(MOUTH - 0.5);

  material.colorNode = select(
    mouth,
    vec3(0),
    attribute<"vec3">("color", "vec3")
  );

  material.emissiveNode = Fn(() => {
    const light = vec3(0).toVar();

    If(mouth, () => {
      light.assign(mouthLight());
    });

    return light;
  })();

  return material;
}

export interface BoreData {
  bores: Bore[];
  portalCount: number;
}

/** Register prepared bores for camera following and select visible portals. */
export function Bores({
  models,
  name,
}: {
  models: Models<BoreData>;
  name: string;
}) {
  const { bores, portalCount } = models.metadata;
  const camera = useThree((state) => state.camera);

  const renderer = useRenderer();

  const { group, portals, pool, lining, materials, interior, cut } =
    useMemo(() => {
      const materials = {
        lining: createLiningMaterial(),
        portal: createPortalMaterial(),
        inside: createLiningMaterial(false),
      };

      const group = new Group();
      const open = bores.filter((b) => b.openRoad);
      const cut = open.length ? portalCuts(open) : null;

      const interior = open.length
        ? new Mesh(models.geometry("interior"), materials.inside)
        : null;

      if (interior) {
        interior.name = "open highway tunnels";
        group.add(interior);
      }

      const lining = bores.length
        ? new Mesh(models.geometry("lining"), materials.lining)
        : null;

      if (lining) {
        // Only there while something's cut away (see below), but built with
        // the rest and not when a train first goes underground. Collapsing
        // it to a point instead cost 0.1 ms of every frame on an M1.
        lining.visible = false;
        precompileHidden(lining);
        lining.renderOrder = LINING_ORDER;
        lining.name = "tunnel linings";
        group.add(lining);
      }

      // The portals in view as one object (../geometryPool.ts; ?off=portalpool,
      // a mesh a chunk of them).
      // All portals are known up front. Allocate only their vertices,
      // especially for the cable car's handful of tunnel mouths.
      const pieces = Array.from({ length: portalCount }, (_, i) => ({
        geometry: models.geometry("portal" + i),
      }));

      const vertices = pieces.reduce(
        (sum, { geometry }) => sum + geometry.getAttribute("position").count,
        0
      );

      const pool = new GeometryPool(
        materials.portal,
        { position: 3, normal: 3, color: 3, mark: 4, part: 1 },
        [{ layer: 0, receiveShadow: true }],
        canMultiDraw(renderer) && !switchedOff("portalpool"),
        "tunnel portals",
        vertices
      );

      group.add(pool.object);

      if (vertices && pool.object.children.length) {
        precompileHidden(pool.object.children[0]);
      }

      const portals = pieces.map(({ geometry }) => pool.add(geometry));

      return { group, portals, pool, lining, materials, interior, cut };
    }, [bores, models, portalCount, renderer]);

  useEffect(() => underground.add(bores), [bores]);

  useEffect(
    () => () => {
      cut?.();
      interior?.geometry.dispose();
      materials.inside.dispose();
      lining?.geometry.dispose();
      pool.dispose();
      group.clear();
      materials.lining.dispose();
      materials.portal.dispose();
    },
    [group, pool, lining, materials, interior, cut]
  );

  const { grid } = localLightsFor(renderer);
  useFrame(() => {
    if (!grid.enabled || !grid.occlusion || !interior) return;
    const geometry = interior.geometry;
    grid.walls.push(
      wallIndex(geometry, () => ({
        position: geometry.attributes.position.array,
      }))
    );
  }, VISIBILITY_PRIORITY);

  // The cut's been opened or closed for this frame by now.
  useFrame(() => {
    if (lining) lining.visible = cutRadius.value > 0;
  }, VISIBILITY_PRIORITY);

  // Choose the two active cuts before terrain patches are batched.
  useFrame(() => {
    cameraPosition.setFromMatrixPosition(camera.matrixWorld);
    cut?.(cameraPosition);
    viewFrustum(camera, frustum);
    pool.begin();

    for (const portal of portals) {
      if (
        portal.box.distanceToPoint(cameraPosition) < PORTAL_RANGE &&
        frustum.intersectsBox(portal.box)
      ) {
        pool.draw(portal, 0);
      }
    }

    pool.end();
  }, VIEW_PRIORITY);

  return <primitive object={group} name={name} />;
}

/** The ground cut away around what's followed through a tunnel. */
function Cutaway() {
  const cut = useMemo(createCutaway, []);

  useEffect(() => cut.dispose, [cut]);

  useFrame((_, delta) => cut.update(delta), PROJECTION_PRIORITY);

  return <primitive object={cut.mesh} name="tunnel cutaway" />;
}

/**
 * The road tunnels: Mt Victoria, the Terrace, the bus tunnel and the rest,
 * with a portal at each end. (The railway lays its own, with its track.)
 * And for all of them, the ground cut away around a bus or train the
 * camera's following through one.
 */
export function Tunnels() {
  return (
    <>
      <Cutaway />
      <PreparedModels<BoreData> url={TUNNELS_URL + "/road.bin"}>
        {(models) => <Bores models={models} name="road tunnels" />}
      </PreparedModels>
    </>
  );
}
