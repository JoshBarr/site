import { localLightsFor } from "../air/localLights";
import { WindowAtlas } from "./windowAtlas";
import { StreetWindows, type WindowPage, windowStandIns } from "./windowDetail";
import { windowSpill } from "./windowSpill";
import { bindingsFor } from "../lighting/bindings";
import { useTerrainHorizon } from "../terrain/horizon";
import {
  type RefObject,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { VISIBILITY_PRIORITY } from "../frameOrder";
import { admissionFor } from "../world/admission";
import { Layer } from "../world/residency";
import { WorldQuery } from "../world/sources";
import { useFrame, useThree } from "@react-three/fiber";
import { Box3, type Camera, Frustum, Vector3 } from "three/webgpu";
import {
  MID_SHADOW_LAYER,
  lightsFor,
  NEAR_SHADOW_LAYER,
  REFLECTION_LAYER,
} from "../environment";
import { addLoadingSource, hasFirstViewLoaded, track } from "../loading";
import { castsNearShadow, casterFrustum } from "../landmarks/nearShadow";
import { canMultiDraw } from "../multiDraw";
import { MIRROR_KEEP, MIRROR_WIDE } from "../ocean/keptMirror";
import { isWebGPU, useRenderer } from "../renderer";
import { hazeHeight } from "../haze";
import { pixelAngle } from "../landmarks/common";
import { setCityLights } from "../skyglow";
import { switchedOff } from "../stats";
import { drawnAssets } from "../sceneInfo";
import { AO, aoFor } from "../ao";
import { TileIndex } from "../terrain/manifest";
import { createLightsMaterial, PooledLights } from "./lights";
import { BuildingIndex, BuildingTile, loadBuildingIndex } from "./manifest";
import {
  createBuildingMaterials,
  isFar,
  shadeFor,
  shadeOfBlock,
} from "./material";
import { blockDistance, nearestTo } from "./peaks";
import { HAS_WINDOWS } from "./plainFirst";
import { clearModelled, setModelled } from "./modelled";
import { ModelTiles } from "./modelTiles";
import { PooledBuildings, PoolRange, TileDraw } from "./pool";
import { surroundings } from "../traffic/skyline";
import { BuildingCache, selectTiles, tileBounds, TileObjects } from "./tiles";
import { MidCoverage } from "./midCoverage";
import { createBuildingViews } from "./views";
import { viewFrustum } from "../world/coverage";
import { scheduleFor } from "../stagger";

/**
 * Buildings have eaves within this, m. Past it the boards are about a pixel
 * deep, and roofs can be plainer too (./farIndex.ts).
 */
const EAVES_REACH = switchedOff("eavesreach") ? Infinity : 220;

/** Whether a tile's blocks each have the least shader that shows them. */
const SHADE_BLOCKS = !switchedOff("blockshades");

/**
 * The shade for a block of a tile that's all far off, no landmark's lights on
 * it: the same as shadeOfBlock, but how far off each is makes no odds, and by
 * night there are thousands of them.
 */
const shadeOfFar: TileDraw["shadeOf"] = ({ marks }, i, whole) =>
  !marks || marks[i] ? whole : "bare";

/** And within this in the sea, whose picture is half as fine and broken up. */
const MIRRORED_EAVES_REACH = switchedOff("eavesreach") ? Infinity : 100;

/** In view and within this, m, what casts has its roofs whole. */
const CAST_WHOLE_REACH = switchedOff("eavesreach") ? Infinity : 100;

/** Every hand-made building whole at any distance, to compare with. */
const WHOLE = switchedOff("detaillod");

interface BuildingViews {
  views: boolean;
  reflection: RefObject<Camera | null>;
  shadows: boolean;
}

export interface BuildingsQuality {
  lodFactor: number;
  /** Finest level to draw. */
  maxLevel?: number;
  /** Triangles kept loaded, drawn or not. */
  maxTriangles: number;
  /** Draw into the harbour's reflection too. */
  reflections: boolean;
  /**
   * Load every tile up to this level once the first view is in, wherever
   * the camera is, so panning never finds the distant city missing.
   */
  preloadLevel: number;
}

export const BUILDINGS_DESKTOP: BuildingsQuality = {
  lodFactor: 1.65,
  // A whole turn anywhere needs 4.1M at most, over Newtown
  // (scripts/buildings/shell.mjs took the finest level to 22.7M triangles),
  // and the ones modelled by hand (./models.ts) are up to 0.6M more.
  maxTriangles: 5_600_000,
  reflections: true,
  // Keep the coarse skyline warm. Load level-five blocks only for active views.
  preloadLevel: 4,
};

// Mobile keeps the detailed houses closer in.
export const BUILDINGS_MOBILE: BuildingsQuality = {
  lodFactor: 1.2,
  // As the desktop's: 2.6M at most, and the models.
  maxTriangles: 3_200_000,
  reflections: false,
  preloadLevel: 4,
};

/**
 * Wellington City's buildings, streamed in tiles over the
 * terrain. They cast into the near shadow map, so mount them alongside
 * something that fits it to the view (Landmarks does). `lights` (0..1), how
 * far through lighting-up, turns on their windows one by one, for night, up
 * to `occupancy` of them lit; the coarser
 * tiles draw the buildings they leave out as points of light, and the city
 * lights the haze (see skyglow).
 */
export function Buildings({
  terrain,
  quality,
  views,
  reflection,
  shadows,
  lights = 0,
  preloadLights = false,
  occupancy = 0.4,
}: BuildingViews & {
  terrain: TileIndex;
  quality: BuildingsQuality;
  lights?: number;
  /** Warm up distant light-only tiles just before dusk. */
  preloadLights?: boolean;
  occupancy?: number;
}) {
  const [index, setIndex] = useState<BuildingIndex | null>(null);
  const { windowLights, windowsLit } = bindingsFor(useRenderer());

  useEffect(() => {
    windowLights.value = lights;
    windowsLit.value = occupancy;
  }, [lights, occupancy, windowLights, windowsLit]);

  useEffect(() => {
    track(loadBuildingIndex(terrain)).then(
      (index) => {
        const { origin, rootSize } = terrain.manifest;
        const [e, n] = index.manifest.origin;

        if (
          e !== origin[0] ||
          n !== origin[1] ||
          index.manifest.rootSize !== rootSize
        ) {
          throw new Error("buildings were built for a different terrain frame");
        }

        const finest = index.manifest.levels.find(
          ({ level }) => level === index.maxLevel
        )!;

        setCityLights(
          rootSize,
          2 ** index.maxLevel,
          finest.tiles.map(([x, y, , , , , , , , , , , windowWall = 0]) => ({
            x,
            y,
            windowWall,
          }))
        );
        setIndex(index);
      },
      (e) => console.error(e)
    );
  }, [terrain]);

  return (
    index && (
      <BuildingTiles
        views={views}
        reflection={reflection}
        shadows={shadows}
        index={index}
        quality={quality}
        loadLights={preloadLights || lights > 0}
      />
    )
  );
}

/**
 * The buildings are drawn in the sea's mirror until lighting-up is this far
 * through: all the way, when the sky's as dark as it gets. What shows of
 * them in the mirror is their mass against the sky (at dusk the harbour off
 * the city goes pale without it); against a night sky there's none to see,
 * and their lights are in the mirror as points regardless. Drawing them in
 * it costs over a millisecond of the overview's frame on an M1, which at
 * night is what took it past a 60 Hz screen's budget (?off=mirrornight to
 * draw them always).
 */
const MIRRORED_UNTIL = 1;

const bounds = new Box3();
const cameraFrustum = viewFrustum();

// A tile inside all six planes needs just its original draw.
function crossesEdge(view: Frustum, { min, max }: Box3) {
  for (const {
    normal: { x, y, z },
    constant,
  } of view.planes) {
    if (
      x * (x < 0 ? max.x : min.x) +
        y * (y < 0 ? max.y : min.y) +
        z * (z < 0 ? max.z : min.z) +
        constant <
      0
    )
      return true;
  }

  return false;
}

const mirrorFrustum = viewFrustum();
const nearFrustum = new Frustum();
const midFrustum = new Frustum();
const eye = new Vector3();

function BuildingTiles({
  index,
  quality,
  loadLights,
  views,
  reflection,
  shadows,
}: BuildingViews & {
  index: BuildingIndex;
  quality: BuildingsQuality;
  loadLights: boolean;
}) {
  const camera = useThree((state) => state.camera);
  const schedule = scheduleFor(camera);
  const reads = admissionFor(camera);
  const world = useContext(WorldQuery);
  const renderer = useRenderer();
  const { midShadowLight, nearShadowLight } = lightsFor(renderer);

  const { windowLights, windowsLit, hazeDensity, sunIntensity, moonlit } =
    bindingsFor(renderer);

  const { grid, active } = localLightsFor(renderer);
  const spill = !switchedOff("windowspill");

  const {
    cache,
    material,
    lightsMaterial,
    pool,
    lightPool,
    floodlights,
    models,
  } = useMemo(() => {
    const pooled = canMultiDraw(renderer) && !switchedOff("buildingpool");

    const atlas =
      switchedOff("streetwindows") || switchedOff("windows")
        ? undefined
        : new WindowAtlas(quality.reflections ? 256 : 128);

    const { material, shades, floodlights } = createBuildingMaterials(
      index.manifest,
      pooled,
      atlas
    );

    const lightsMaterial = createLightsMaterial(index.manifest.encoding);

    // Every tile's buildings drawn as one object a pass (./pool.ts);
    // ?off=buildingpool, or on the WebGL fallback, a mesh a tile.
    const pool = pooled
      ? new PooledBuildings(material, quality.reflections, shades)
      : undefined;

    const lightPool =
      pool && !switchedOff("lightpool")
        ? new PooledLights(
            lightsMaterial,
            quality.reflections,
            index.manifest.levels.reduce(
              (n, level) => n + level.tiles.length,
              0
            )
          )
        : undefined;

    // Those modelled by hand (./modelTiles.ts).
    const models = new ModelTiles({
      multiDraw: canMultiDraw(renderer),
      mirrored: quality.reflections,
      changed: () => schedule.invalidate("near"),
    });

    const cache = new BuildingCache(index, material, lightsMaterial, {
      atlas,
      maxTriangles: quality.maxTriangles,
      preloadLevel: quality.preloadLevel,
      setup: ({ mesh, lights }) => {
        if (mesh) {
          castsNearShadow(mesh);
          mesh.layers.enable(MID_SHADOW_LAYER);
        }

        // The lights are in the sea's mirror always; the buildings by the
        // frame (see MIRRORED_UNTIL).
        if (quality.reflections) lights?.layers.enable(REFLECTION_LAYER);
      },
      pool,
      lightPool,
      models,
    });

    return {
      cache,
      material,
      lightsMaterial,
      pool,
      lightPool,
      floodlights,
      models,
    };
  }, [index, quality, renderer, schedule]);

  useEffect(
    () =>
      reads.memory?.watch(
        Layer.Buildings,
        (storage) => cache.measureStorage(storage),
        cache
      ),
    [reads, cache]
  );

  useEffect(
    () =>
      addLoadingSource(
        () => cache.loading,
        () => cache.queued
      ),
    [cache]
  );

  useEffect(
    () => () => {
      cache.dispose();
      material.dispose();
      lightsMaterial.dispose();
    },
    [cache, material, lightsMaterial]
  );

  const detail = useMemo(
    () =>
      switchedOff("streetwindows") || switchedOff("windows")
        ? null
        : new StreetWindows(
            quality.reflections ? 22 : 14,
            !switchedOff("windowdepth")
          ),
    [quality, cache]
  );

  useEffect(() => {
    if (!detail) return;
    const blanks = windowStandIns(material, quality.reflections);
    cache.group.add(...blanks);

    return () => {
      detail.finish(true);

      for (const blank of blanks) {
        blank.removeFromParent();
        blank.geometry.dispose();
      }
    };
  }, [detail, cache, material, quality]);

  const alwaysMirrored = useMemo(() => switchedOff("mirrornight"), []);
  const horizon = useTerrainHorizon();
  const selected = useRef<BuildingTile[]>([]);
  const visible = useRef(new Set<TileObjects>());

  useEffect(() => {
    // Decoded into, a tile at a time: hundreds of KB, four times a second.
    let world = new Float32Array(0);

    surroundings.buildings = function* (probe) {
      // A copy, as they're selected now: between tiles the frames go on, and
      // fill the list again.
      for (const tile of selected.current.slice()) {
        if (
          tile.minX > probe.x + 260 ||
          tile.maxX < probe.x - 260 ||
          tile.minZ > probe.z + 260 ||
          tile.maxZ < probe.z - 260
        )
          continue;
        const entry = cache.use(tile);
        const range = entry?.range;

        if (range && pool) {
          const { indexArray } = pool.shadowBuffers(range);

          if (world.length < range.vertices * 3)
            world = new Float32Array(range.vertices * 3);
          yield* probe.buildings(
            pool.worldPositions(range, index.manifest.encoding, world),
            indexArray.subarray(range.index, range.index + range.indices)
          );
        } else if (entry?.mesh?.geometry.index) {
          const g = entry.mesh.geometry;
          yield* probe.buildings(
            g.attributes.position.array,
            entry.mesh.geometry.index.array
          );
        }

        yield;
      }
    };

    return () => {
      delete surroundings.buildings;
    };
  }, [cache, pool]);

  // The sea's kept mirror (../ocean/keptMirror.ts) is wider than the view,
  // and the tiles past the view's sides are drawn into it alone.
  const wide = quality.reflections ? MIRROR_WIDE : 1;
  const kept = quality.reflections && MIRROR_KEEP > 0 && isWebGPU(renderer);
  const beside = useRef(new Set<BuildingTile>());

  /** The pooled tiles shown this frame, and how far each is: nearest first. */
  const pooled = useRef<
    (TileDraw & { range: PoolRange; far: number; clipped: boolean })[]
  >([]);

  /** What's cast into the mid shadow map, summed up, last frame. */
  const midSum = useRef(0);

  const options = useMemo(() => ({ ...quality, wide }), [quality, wide]);

  const planViews = useMemo(
    () => (views ? createBuildingViews(index, quality) : null),
    [index, quality, views]
  );

  // Only the camera-driven selector needs to hold casters after a turn.
  // The independent mid view already selects everything in its footprint.
  const cached = !!pool;

  const coverage = useMemo(
    () => (cached && !planViews ? new MidCoverage() : null),
    [cached, planViews]
  );

  useFrame((_, delta) => {
    cache.loadLights = loadLights;
    const lit = windowLights.value > 0;

    const mirrored =
      quality.reflections &&
      (alwaysMirrored || windowLights.value < MIRRORED_UNTIL);

    const next = new Set<TileObjects>();
    const order = pooled.current;
    lightPool?.begin();

    order.length = 0;

    const by = {
      night: lit,
      moonlit: moonlit.value > 0,
      spilling: grid.count > 0 || active.value > 0,
      floodlit: false,
    };

    const shadeOf: TileDraw["shadeOf"] = (
      { blocks, marks, floods },
      i,
      whole
    ) => {
      by.floodlit = lit && !!floods?.[i];

      if (!SHADE_BLOCKS && !by.floodlit) return whole;

      return shadeOfBlock(
        blocks ? blockDistance(eye, blocks, i) : 0,
        marks?.[i] ?? HAS_WINDOWS,
        whole,
        by
      );
    };

    const shadowsOn = sunIntensity.value > 0 && (!planViews || shadows);

    const midOn = shadowsOn && !switchedOff("midshadow");
    const nearOn = shadowsOn && (!planViews || !switchedOff("nearshadow"));

    const drawNear = nearOn && (!cached || nearShadowLight.shadow.needsUpdate);

    const drawMid = midOn && (!cached || midShadowLight.shadow.needsUpdate);
    coverage?.begin();

    if (drawNear || (planViews && nearOn))
      casterFrustum(nearShadowLight, nearFrustum);

    if (midOn) casterFrustum(midShadowLight, midFrustum);

    cache.beginViews();

    const plan = planViews?.(cache, {
      camera,
      // At night the mirror still needs the light sprites from these tiles.
      mirror: quality.reflections ? reflection.current : null,
      near: nearOn ? nearFrustum : null,
      mid: midOn ? midFrustum : null,
    });

    if (plan) {
      selected.current.length = 0;
      beside.current.clear();

      for (const tile of plan.main) selected.current.push(tile);

      for (const tile of plan.mirror) {
        if (!plan.main.has(tile)) beside.current.add(tile);
      }

      if (plan.nearChanged && nearOn && !nearShadowLight.shadow.needsUpdate)
        schedule.invalidate("near");
    } else {
      selectTiles(
        index,
        cache,
        camera,
        options,
        selected.current,
        beside.current
      );
    }

    let sum = 0;
    let buildingCount = 0;
    let nearest = Infinity;

    // How near the nearest tile is that leaves buildings out: one of a
    // coarser level, or one not in yet. Nearer than it, every building's a
    // model, and the terrain needn't paint their footprints (./modelled.ts).
    let leftOut = plan?.cameraMissing ? 0 : Infinity;

    eye.setFromMatrixPosition(camera.matrixWorld);
    const frustum = pool && cameraFrustum(camera);

    for (const tile of plan?.all ?? selected.current) {
      const objects = cache.use(tile);
      const main = plan ? plan.main.has(tile) : !beside.current.has(tile);

      if ((!plan || main) && (!objects || tile.level < index.maxLevel)) {
        const { minX, maxX, minZ, maxZ } = tile.bounds;
        const dx = Math.max(minX - eye.x, 0, eye.x - maxX);
        const dz = Math.max(minZ - eye.z, 0, eye.z - maxZ);

        leftOut = Math.min(leftOut, Math.hypot(dx, dz));
      }

      // A coarse tile can contain only lights, or be an empty placeholder.
      // It still replaces any finer casters we retained in this branch.
      if (!objects && !coverage) continue;
      tileBounds(tile, bounds);

      const mid = plan
        ? plan.mid.has(tile)
        : midOn && midFrustum.intersectsBox(bounds);

      if (mid) coverage?.include(tile);

      if (!objects) continue;

      // Bound visibility by the shortest path entirely at the higher
      // endpoint. Preserve nearer city lights and their volume contribution.
      const distance = bounds.distanceToPoint(eye);
      const highest = Math.max(eye.y, bounds.max.y, 0);

      const lost =
        windowLights.value === 1 &&
        distance * hazeDensity.value * Math.exp(-highest / hazeHeight.value) >
          Math.log(2048);

      const seen = main && !lost && !horizon?.hidesBox(bounds, eye);

      const reflected =
        !lost && (plan ? plan.mirror.has(tile) : quality.reflections);

      let patch: WindowPage | undefined;

      if (
        detail &&
        objects.windows &&
        seen &&
        distance < 95 &&
        (objects.mesh || objects.range)
      ) {
        const { mesh, range } = objects;
        patch = detail.use(
          objects,
          objects.windows.layout,
          () => {
            if (range && pool) {
              const { extras, index: attribute } = pool.shadowBuffers(range);

              return {
                p: pool.worldPositions(range, index.manifest.encoding),
                e: extras.subarray(
                  range.vertex * 4,
                  (range.vertex + range.vertices) * 4
                ),
                attribute,
                start: range.index,
                count: range.indices,
              };
            }

            const g = mesh!.geometry;

            return {
              p: g.attributes.position.array,
              e: g.attributes.extra.array,
              attribute: g.index!,
              start: 0,
              count: g.index!.count,
            };
          },
          material,
          eye,
          (m) => {
            castsNearShadow(m);
            m.layers.enable(MID_SHADOW_LAYER);

            if (quality.reflections) m.layers.enable(REFLECTION_LAYER);
            cache.group.add(m);
          },
          () => {
            schedule.invalidate("near");
            schedule.invalidate("mid");
          }
        );

        if (patch)
          patch.mesh.layers[reflected && mirrored ? "enable" : "disable"](
            REFLECTION_LAYER
          );
      }

      if (
        grid.enabled &&
        tile.level === index.maxLevel &&
        distance < (grid.occlusion ? 165 : 70)
      ) {
        const { range, mesh } = objects;

        const night = spill && seen && distance < 70 ? windowLights.value : 0;

        if (range && pool) {
          windowSpill(
            grid,
            range,
            () => {
              const { extras, indexArray } = pool.shadowBuffers(range);

              const { vertex, vertices, index: first, indices } = range;

              return {
                position: pool.worldPositions(range, index.manifest.encoding),
                extra: extras.subarray(vertex * 4, (vertex + vertices) * 4),
                index: indexArray.subarray(first, first + indices),
              };
            },
            night,
            windowsLit.value,
            patch
          );
        } else if (mesh?.geometry.index) {
          const g = mesh.geometry;
          windowSpill(
            grid,
            g,
            () => ({
              position: g.attributes.position.array,
              extra: g.attributes.extra.array,
              index: g.index!.array,
            }),
            night,
            windowsLit.value,
            patch
          );
        }
      }

      // A late page can refine the reflected city while the camera is
      // fixed. Turning past an already resident page needs no refresh.
      if (
        kept &&
        plan &&
        reflected &&
        cache.arrived(objects) &&
        ((mirrored && (objects.mesh || objects.range || objects.models)) ||
          (lit && (objects.lights || objects.lightRange)))
      )
        schedule.invalidate("picture");

      const near = plan
        ? plan.near.has(tile)
        : nearOn && main && nearFrustum.intersectsBox(bounds);

      if (seen) buildingCount += objects.buildingCount;

      if (objects.models)
        models.show(objects.models, {
          main: seen,
          near: drawNear && near,
          mid: drawMid && mid,
          mirror: mirrored && reflected,
        });

      if (lit && objects.lightRange)
        lightPool?.draw(objects.lightRange, seen, reflected);

      // Only standalone meshes and sprites need a group per tile.
      if (objects.mesh || (lit && objects.lights)) {
        next.add(objects);

        const { mesh, lights } = objects;

        if (seen) {
          mesh?.layers.enable(0);
          lights?.layers.enable(0);
        } else {
          mesh?.layers.disable(0);
          lights?.layers.disable(0);
        }

        if (plan) {
          if (near) mesh?.layers.enable(NEAR_SHADOW_LAYER);
          else mesh?.layers.disable(NEAR_SHADOW_LAYER);

          if (mid) mesh?.layers.enable(MID_SHADOW_LAYER);
          else mesh?.layers.disable(MID_SHADOW_LAYER);
        } else if (wide > 1) {
          if (main) mesh?.layers.enable(NEAR_SHADOW_LAYER);
          else mesh?.layers.disable(NEAR_SHADOW_LAYER);
        }

        if (mirrored && reflected) mesh?.layers.enable(REFLECTION_LAYER);
        else mesh?.layers.disable(REFLECTION_LAYER);

        if (reflected) lights?.layers.enable(REFLECTION_LAYER);
        else lights?.layers.disable(REFLECTION_LAYER);

        if (lights) lights.visible = lit;
      }

      // Its place stands for it: a tile's the only one at its level there.
      if (mid && !coverage && !plan) {
        sum += Math.round(tile.minX) * 3 + Math.round(tile.minZ) * 7;
        sum += tile.level * 11 + 1;
      }

      if (objects.range) {
        if (seen) nearest = Math.min(nearest, distance);
        const dx = (tile.minX + tile.maxX) / 2 - camera.position.x;
        const dz = (tile.minZ + tile.maxZ) / 2 - camera.position.z;
        const { range } = objects;

        // Use the closest possible point, including any projecting corners.
        // A tile crossing a fade stays on the fuller shader.
        const from =
          (seen || (mirrored && reflected)) && range.peaks
            ? nearestTo(eye, range.peaks, tile)
            : undefined;

        // By day there's no floodlight on. By night only what one's on needs
        // the shade for it: all of a tile too small to have blocks.
        const floodlit = lit && !!floodlights?.within(tile);
        const { blocks } = range;
        by.spilling = grid.count > 0 || active.value > 0;

        if (floodlit && blocks) range.floods ??= floodlights?.touching(blocks);
        by.floodlit = floodlit && !blocks;
        const shade = from && shadeFor(from, by);

        const blockShades = () => {
          if (!from || !blocks) return undefined;

          if (floodlit) return shadeOf;

          // With the least there is there's no choosing between them.
          if (!SHADE_BLOCKS || shade === "bare") return undefined;

          return isFar(shade) ? shadeOfFar : shadeOf;
        };

        order.push({
          range,
          seen,
          clipped: !!(
            seen &&
            range.blocks &&
            frustum &&
            crossesEdge(frustum, bounds)
          ),
          shade,
          shadeOf: blockShades(),
          bare: distance > EAVES_REACH,
          mirrored: mirrored && reflected,
          mirrorBare: distance > MIRRORED_EAVES_REACH,
          near: drawNear && near,
          castWhole: seen && distance < CAST_WHOLE_REACH,
          mid: drawMid && mid,
          far: dx * dx + dz * dz,
        });
      }
    }

    if (detail?.finish()) {
      schedule.invalidate("near");
      schedule.invalidate("mid");
    }

    drawnAssets.Buildings = buildingCount;

    if (AO) aoFor(renderer).nearest = Number.isFinite(nearest) ? nearest : 0;
    lightPool?.end();

    if (
      plan
        ? midOn && plan.midChanged && (!cached || !drawMid)
        : coverage
          ? midOn && !drawMid && coverage.missing
          : sum !== midSum.current
    ) {
      midSum.current = sum;
      schedule.invalidate("mid");
    }

    for (const objects of visible.current) {
      if (!next.has(objects)) cache.show(objects, false);
    }

    for (const objects of next) {
      cache.show(objects, true);
    }

    if (pool) {
      // Nearest first, as three sorts objects: what's behind is hidden
      // before it's shaded.
      order.sort((a, b) => a.far - b.far);
      pool.begin();

      for (const draw of order) {
        pool.draw(draw.range, draw, draw.clipped ? frustum : undefined);
      }

      if (coverage && drawMid) {
        coverage.refresh((tile) => {
          if (!midFrustum.intersectsBox(tileBounds(tile, bounds))) return false;

          // A placeholder covers an empty branch without using a draw slot.
          if (tile.triangles === 0) return true;
          const objects = cache.use(tile);

          if (!objects) return false;
          const { range } = objects;

          if (objects.models)
            models.show(objects.models, {
              main: false,
              near: false,
              mid: true,
              mirror: false,
            });

          if (!range) return !!objects.models;

          return pool.draw(range, {
            seen: false,
            mirrored: false,
            near: false,
            mid: true,
          });
        });
      }

      pool.end();
    }

    models.update(
      eye,
      pixelAngle.value,
      {
        main: cameraFrustum(camera),
        near: drawNear ? nearFrustum : null,
        mid: drawMid ? midFrustum : null,
        mirror: reflection.current && mirrorFrustum(reflection.current),
      },
      WHOLE
    );

    visible.current = next;
    cache.update(hasFirstViewLoaded(), !!plan, reads);

    if (world)
      world.buildings = {
        index,
        cache,
        pool,
        options,
        mirrored,
        beside: beside.current,
        selected: selected.current,
        plan,
      };

    setModelled(eye, selected.current.length ? leftOut : 0, delta);
  }, VISIBILITY_PRIORITY);

  useEffect(() => clearModelled, []);

  return <primitive object={cache.group} name="buildings" />;
}
