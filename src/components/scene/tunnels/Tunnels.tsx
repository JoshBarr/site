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
import { Fn, If, attribute, cos, float, mix, select, vec3 } from "three/tsl";
import { skyBrightness } from "../environment";
import { GeometryPool, viewFrustum } from "../geometryPool";
import { canMultiDraw } from "../multiDraw";
import { useRenderer } from "../renderer";
import { precompileHidden } from "../pipelines";
import { switchedOff } from "../stats";
import type { Models } from "../assets/modelPack";
import { PreparedModels } from "../assets/PreparedModels";
import { roadColor } from "../traffic/markings";
import { Bore, TUNNELS_URL, underground } from "./bores";
import { LAMP, LAMP_EVERY, ROAD } from "./geometry";
import { portalCuts } from "./portals";
import { createCutaway, cutaway, cutRadius, LINING_ORDER } from "./reveal";

/**
 * Portals are drawn this near the camera, m: beyond, a headwall's under a
 * pixel or two, and would only glint.
 */
const PORTAL_RANGE = 9000;

/**
 * How bright a lining is under its lamps, as a share of its own tone: by
 * day, and at night, when the eye's used to the dark and a tunnel at its
 * daytime brightness would be the brightest thing for miles. Half way from
 * one lamp to the next it's BETWEEN_LAMPS of that.
 */
const LIT_DAY = 1;
const LIT_NIGHT = 0.4;
const BETWEEN_LAMPS = 0.6;

/** The sky's brightness on a moonless night, as environment.ts has it. */
const NIGHT_SKY = 0.2;

/** 0 by day to 1 on a moonless night, from how much of the sky's light is left. */
const night = float(1)
  .sub(skyBrightness)
  .div(1 - NIGHT_SKY)
  .clamp(0, 1);

/** The lamps themselves, as many times a white wall under them. */
const LAMP_GLOW = 5;

/** What's left of the ground over a lining, at the middle of the cut. */
const GROUND_LEFT = 0.1;

/**
 * A tunnel's mouth, by day and at night: the lamps inside, from outside.
 * Black against daylight, a glow in the dark.
 */
const MOUTH_DAY = 0.004;
const MOUTH_NIGHT = 0.035;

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

  // Pools of light under the lamps, half a spacing in from each end.
  const pool = cos(
    mark.y
      .div(LAMP_EVERY)
      .sub(0.5)
      .mul(2 * Math.PI)
  )
    .mul(0.5)
    .add(0.5);

  const lit = mix(LIT_DAY, LIT_NIGHT, night);

  material.colorNode = Fn(() => {
    // Kept, so a road's wear is worked out once for both its uses.
    const surface = vec3(tone).toVar();

    If(isPart(ROAD), () => {
      surface.assign(roadColor(mark));
    });

    const own = surface.mul(mix(BETWEEN_LAMPS, 1, pool)).mul(lit);

    return throughGround
      ? select(isPart(LAMP), tone.mul(LAMP_GLOW).mul(lit), own)
      : select(isPart(LAMP), vec3(1.3), own.mul(0.36).add(spill(surface)));
  })();

  if (!throughGround) return material;

  material.opacityNode = cutaway().mul(1 - GROUND_LEFT);

  return material;
}

function createPortalMaterial() {
  const material = new MeshStandardNodeMaterial({ roughness: 0.9 });
  material.colorNode = attribute<"vec3">("color", "vec3");
  material.emissiveNode = vec3(
    attribute<"vec4">("mark", "vec4").x.mul(mix(MOUTH_DAY, MOUTH_NIGHT, night))
  );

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
        { position: 3, normal: 3, color: 3, mark: 4 },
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
