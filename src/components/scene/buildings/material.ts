import { spill, SPILL_REACH } from "../air/localLights";
import { type Node, type NodeMaterial } from "three/webgpu";
import {
  Fn,
  attribute,
  positionLocal,
  If,
  abs,
  bool,
  cameraPosition,
  cameraViewMatrix,
  cameraWorldMatrix,
  cubeTexture,
  dFdx,
  dFdy,
  dot,
  exp,
  float,
  floor,
  fract,
  fwidth,
  hash,
  max,
  min,
  mix,
  normalViewGeometry,
  normalWorldGeometry,
  positionViewDirection,
  positionWorld,
  select,
  sign,
  smoothstep,
  step,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { VERTICAL_SCALE } from "../terrain/scale";
import { rendererNode } from "../rendererResources";
import { switchedOff } from "../stats";
import { SKY_RANGE, vehicleSkyFor } from "../traffic/vehicleSky";
import { interior } from "./interior";
import { roomMap } from "./roomMap";
import { cladding, ironSlope, weathering } from "./finishes";
import { createFloodlights } from "./floodlights";
import type { BuildingsManifest } from "./manifest";
import type { Shade } from "./pool";
import { WALL as LAYOUT_WALL, WindowAtlas, wallOpening } from "./windowAtlas";
import {
  OPENINGS,
  CLADDING,
  DARK_BUILDINGS,
  LATER_ROWS,
  OCCUPANCY_OFFSET,
  STOREY,
} from "./seed";
import { createBareMaterial, createDistantMaterial } from "./distant";
import {
  BAY,
  LAMP_SPACING,
  STREET_BUSIER,
  UNRESOLVED,
  WALL_ROUGHNESS,
  WARM,
  WINDOW_BRIGHTNESS,
  band,
  bayAlong,
  createSettled,
  createWallMaterial,
  greyOf,
  isTower,
  lampsAt,
  occlude,
  storeyAt,
  towerOpening,
  uprightness,
  wallOf,
  windowChance,
  windowLight,
  windowLights,
  windowShape,
  windowShare,
  windowsLit,
} from "./wall";

// Buildings in the scene's greys: one tone per building, roofs from black
// iron to pale membrane like the terrain's footprints, darker toward the
// street. Close up, weathering varies the grey beneath the profiles.

/** Distance fades in metres, in addition to the projected pixel limits. */
const ROOM_FADE = [24, 48];
const FINISH_FADE = [60, 95];
const FRAME_FADE = [145, 240];
const TOWER_FADE = [370, 640];

/**
 * The least shader that shows all there is to see of a tile, its nearest
 * building and nearest tower `any` and `towers` m off; none for the full
 * one. Code that comes to nothing is still slow to have in a shader, so
 * there's one without each lot of it.
 *
 * Past the last visible frame or reflection only the night's lights need the
 * panes: it's "distant" by night and "bare" by day. Before that it's "plain",
 * or "daylit" by day, once the rooms and the cladding have faded out, and
 * once it's out of reach of the street's lights if any are `spilling`. A
 * landmark `floodlit` by night has one of its own.
 */
export function shadeFor(
  { any, towers }: { any: number; towers: number },
  {
    night,
    spilling,
    floodlit,
  }: {
    night: boolean;
    spilling: boolean;
    floodlit: boolean;
  }
): Shade | undefined {
  const far = any > FRAME_FADE[1] && towers > TOWER_FADE[1];

  if (
    !far &&
    any <= Math.max(ROOM_FADE[1], FINISH_FADE[1], spilling ? SPILL_REACH : 0)
  )
    return undefined;

  if (night && floodlit) return "floodlit";

  if (!far) return night ? "plain" : "daylit";

  return night ? "distant" : "bare";
}

/**
 * Uplights at a landmark's foot: this far apart, metres, each a pool this
 * wide at the ground and widening by this much per metre up.
 */
const UPLIGHT_SPACING = 6;
const UPLIGHT_WIDTH = 0.8;
const UPLIGHT_SPREAD = 0.35;

/**
 * The camera's materials: everything there is to a building, and the shades
 * of it for tiles further off (see shadeFor), which leave out what comes to
 * nothing there. `floodlit` is whether a tile has a landmark in it, and so
 * needs the shade that can show one.
 */
export function createBuildingMaterials(
  { landmarks, encoding }: BuildingsManifest,
  split: boolean,
  atlas?: WindowAtlas
) {
  const floodlights = landmarks ? createFloodlights(landmarks) : null;
  const material = createBuildingMaterial(null, floodlights, atlas);
  const shades: Partial<Record<Shade, NodeMaterial>> = {};

  if (split) {
    if (!switchedOff("plainfacades")) {
      shades.plain = createBuildingMaterial("plain", null, atlas);
      shades.daylit = createBuildingMaterial("daylit", null, atlas);

      if (floodlights)
        shades.floodlit = createBuildingMaterial("plain", floodlights, atlas);
    }

    if (!switchedOff("distantfacades")) {
      shades.distant = createDistantMaterial(atlas);
      shades.bare = createBareMaterial();
    }

    // Indirect commands select one tile frame through firstInstance. Street
    // window inserts share this material but already use world coordinates.
    const world = Fn((builder) => {
      if (!builder.geometry?.hasAttribute("buildingFrame"))
        return positionLocal;
      const q = attribute("position", "vec4");
      const frame = attribute("buildingFrame", "vec4");
      const xz = frame.xy.add(q.xz.mul(frame.zw));
      const ground = q.w.mul(encoding.ground.range).add(encoding.ground.min);

      const y = ground
        .mul(VERTICAL_SCALE)
        .add(q.y.mul(encoding.rel.range).add(encoding.rel.min));

      return vec3(xz.x, y, xz.y);
    })();

    for (const surface of [material, ...Object.values(shades)])
      surface.positionNode = world;
  }

  material.addEventListener("dispose", () => {
    for (const shade of Object.values(shades)) shade.dispose();
    floodlights?.map.dispose();
  });

  return { material, shades, floodlit: floodlights?.within ?? (() => false) };
}

/**
 * Vertices are in world space, on the exaggerated terrain at their real
 * height (tiles.ts), with their height above the building's ground and its
 * seed beside them. Geometry has no normals, so it's flat shaded from
 * screen-space derivatives.
 */
function createBuildingMaterial(
  finish: "plain" | "daylit" | null,
  floodlights: ReturnType<typeof createFloodlights> | null,
  atlas?: WindowAtlas
) {
  // The others show the night's lights as they come on.
  const night = finish !== "daylit";
  const { settle, run } = createSettled();

  const material = createWallMaterial();
  const { aboveGround, up, parts, profile: packed, ends } = wallOf();

  const seed = settle("float", parts.seed);
  const windowless = settle("float", parts.windowless);
  const grey = greyOf({ ...parts, seed }, aboveGround);
  const { roof } = grey;
  const albedo = settle("float", grey.albedo);

  // The geometric normal determines the wall or roof even when the
  // lighting normal follows a corrugation. Snap the horizontal tangent
  // before projecting kilometres of world position onto it. A raw
  // derivative normal would make both the windows and the ribs crawl.
  const p = positionWorld;
  const normal = normalWorldGeometry;
  const across = settle("vec2", vec2(normal.z.negate(), normal.x));

  const axis = settle(
    "vec2",
    sign(across).mul(step(abs(across.yx).mul(Math.SQRT2 - 1), abs(across)))
  );

  const tangent = settle(
    "vec2",
    axis.mul(mix(1, Math.SQRT1_2, abs(axis.x.mul(axis.y))))
  );

  const alongWall = dot(p.xz, tangent);

  // Project each pixel step onto the profile before measuring it. A
  // step along a rib shouldn't soften the highlight across the rib.
  const dx = settle(
    "float",
    vec2(dot(dFdx(p.xz), tangent), dot(dFdy(p.xz), tangent))
      .length()
      .max(0.001)
  );

  const distance = settle("float", cameraPosition.distance(p));

  const finishWeight = float(1).sub(
    smoothstep(FINISH_FADE[0], FINISH_FADE[1], distance)
  );

  const profile = settle("float", packed);
  const face = settle("float", profile.mod(256));

  const layoutWall = settle(
    "bool",
    face.greaterThanEqual(LAYOUT_WALL).and(face.lessThan(LAYOUT_WALL + 8))
  );

  const insetPane = settle(
    "bool",
    face.greaterThanEqual(244).and(face.lessThan(249))
  );

  const tower = settle("bool", isTower(face));

  const postwar = settle(
    "bool",
    face.greaterThanEqual(LATER_ROWS).and(face.lessThan(LATER_ROWS + 16))
  );

  const rows = select(postwar, face.sub(LATER_ROWS), face);
  const kind = settle("float", floor(profile.div(256)).mod(4));
  const iron = floor(profile.div(1024)).mod(2);

  const style = settle(
    "float",
    floor(profile.div(2048))
      .mod(4)
      .add(select(postwar, 4, 0))
  );

  const state = style.equal(OPENINGS.state);
  const split = style.equal(OPENINGS.split);
  const stucco = style.equal(OPENINGS.stucco);
  const terrace = style.equal(OPENINGS.terrace);
  const sash = style.equal(OPENINGS.sash).or(style.equal(OPENINGS.bay));
  const dy = settle("float", fwidth(up).max(0.001));

  const upright = settle("float", uprightness(normal));

  const finishes = !finish && !switchedOff("finishes");
  const weathered = finishes && !switchedOff("weathering");
  const pitched = normal.y.greaterThan(0.6).and(normal.y.lessThan(0.995));

  // A miss on a layout wall is solid cladding, never a second procedural
  // grid.
  //
  // Past the frames only the night's lights need the baked rectangles, and
  // not where there'd be no light to show: panes too small to be drawn,
  // and a building with nobody in. The lookup's up to seven reads a pixel.
  const unseen =
    finish && !floodlights
      ? max(dx.div(BAY), dy.div(STOREY))
          .greaterThanEqual(UNRESOLVED[1])
          .or(hash(seed.add(OCCUPANCY_OFFSET)).lessThan(DARK_BUILDINGS))
      : bool(false);

  const opening =
    atlas &&
    settle(
      "vec4",
      wallOpening(
        atlas.map,
        layoutWall.and(
          night
            ? distance
                .lessThan(FRAME_FADE[1])
                .or(windowLights.greaterThan(0).and(unseen.not()))
            : distance.lessThan(FRAME_FADE[1])
        ),
        profile,
        ends
      )
    );

  const code = opening
    ? settle("float", select(layoutWall, opening.w, face))
    : face;

  const panel = opening
    ? settle("vec3", select(layoutWall, opening.xyz, ends.xyz))
    : ends.xyz;

  const planned = settle(
    "bool",
    code.greaterThanEqual(208).and(code.lessThan(224))
  );

  const mapped = settle(
    "bool",
    code.greaterThanEqual(254).or(planned).or(insetPane)
  );

  const storey = settle(
    "float",
    select(tower, ends.y, storeyAt(up, profile, style, postwar))
  );

  const level = settle("float", select(mapped, 0, floor(storey)));

  const bay = settle(
    "float",
    select(tower, ends.x, select(mapped, panel.z.round(), bayAlong(ends, axis)))
  );

  const x = fract(bay);
  const y = fract(storey);
  // Diffuse grey, transmitted light, reflective glass and the whole
  // window including its frame. Keep the cladding off all four edges.
  const glass = !switchedOff("windows");

  const rooms =
    glass && !finish && !switchedOff("interiors") ? roomMap() : undefined;

  if (rooms) material.addEventListener("dispose", () => rooms.dispose());

  // Estimate office use from the façade. Cladding survives the atlas and
  // street mesh repack, whereas a mapped wall no longer carries row count.
  const roomFade = smoothstep(ROOM_FADE[0], ROOM_FADE[1], distance);

  const office = tower
    .or(kind.equal(CLADDING.panels))
    .or(face.greaterThanEqual(4).and(face.lessThan(LATER_ROWS)));

  // Repetition on large façades is visible from across the harbour.
  const near = distance.lessThan(select(tower, TOWER_FADE[1], FRAME_FADE[1]));

  const facade = Fn(() => {
    const result = vec4(albedo, 0, 0, 0).toVar();

    // Take derivatives before branching on distance and wall orientation.
    const w = dx.div(BAY).toVar();
    const h = dy.div(STOREY).toVar();

    const resolved = float(1).sub(
      smoothstep(UNRESOLVED[0], UNRESOLVED[1], max(w, h))
    );

    const detail = float(1).sub(
      smoothstep(FRAME_FADE[0], FRAME_FADE[1], distance)
    );

    // At a rectangle edge the next pixel can be on the blank wall.
    // Limit that UV jump so filtering cannot light the outer frame.
    const footprint = fwidth(panel.xy).max(0.001).toVar();

    const uvWidth = select(layoutWall, footprint.min(0.03), footprint).toVar();

    // A roof has none of it: most of what's seen of the city from the air.
    If(upright.lessThanEqual(0).and(tower.not()).and(mapped.not()), () => {
      result.x.assign(albedo);
    })
      .ElseIf(tower, () => {
        const clear = towerOpening(code, x, y, uvWidth);

        const fade = float(1).sub(
          smoothstep(TOWER_FADE[0], TOWER_FADE[1], distance)
        );

        const coverage = clear.mul(resolved);
        result.y.assign(coverage);

        if (glass) {
          const glassMask = coverage.mul(fade);
          result.w.assign(glassMask);
          result.z.assign(glassMask);
          result.x.assign(mix(result.x, mix(0.035, 0.088, y), glassMask));
        }
      })
      .ElseIf(mapped, () => {
        const u = panel.x;
        const v = panel.y;
        const door = rows.equal(255).or(code.equal(208)).or(code.equal(245));
        const opaque = door.or(insetPane.and(code.notEqual(244)));

        // Past the frame fade there's only the lit opening, without its bars
        // and trim.
        result.y.assign(select(opaque, 0, resolved));

        If(distance.lessThan(FRAME_FADE[1]), () => {
          const inset = band(u, [0.05, 0.95], uvWidth.x).mul(
            band(v, [0.04, 0.96], uvWidth.y)
          );

          const mullion = band(u, [0.48, 0.52], uvWidth.x).mul(ends.w);
          const rail = band(v, [0.48, 0.52], uvWidth.y).mul(select(sash, 1, 0));
          const grid = code.sub(208);
          const panes = grid.mod(4).max(1);
          const crossbar = floor(grid.div(4));

          const barAt = select(
            crossbar.equal(1),
            0.5,
            select(crossbar.equal(2), 0.74, 0.78)
          );

          const bars = band(
            fract(u.mul(panes)),
            [0.018, 0.982],
            uvWidth.x.mul(panes)
          );

          const horizontal = band(v.sub(barAt), [-0.013, 0.013], uvWidth.y).mul(
            select(crossbar.equal(0), 0, 1)
          );

          const painted = band(u, [0.033, 0.967], uvWidth.x)
            .mul(band(v, [0.034, 0.966], uvWidth.y))
            .mul(bars)
            .mul(float(1).sub(horizontal));

          const clear = select(
            insetPane,
            select(code.equal(244), 1, 0),
            select(
              planned,
              painted,
              inset.mul(float(1).sub(max(mullion, rail)))
            )
          );

          result.y.mulAssign(mix(1, clear, detail));

          if (glass) {
            const shade = select(
              door,
              mix(0.32, 0.065, inset),
              mix(0.36, mix(0.032, 0.079, v), clear)
            );

            result.w.assign(detail);

            const joinery = select(
              code.equal(244),
              mix(0.032, 0.079, v),
              select(
                code.equal(245),
                0.07,
                select(
                  code.equal(246),
                  0.36,
                  select(code.equal(247), 0.16, 0.28)
                )
              )
            );

            result.x.assign(
              mix(result.x, select(insetPane, joinery, shade), detail)
            );
            result.z.assign(select(door, 0, clear.mul(detail)));
          }
        });
      })
      .ElseIf(
        windowless
          .lessThan(0.5)
          .and(rows.greaterThan(0))
          .and(layoutWall.not())
          .and(upright.greaterThan(0))
          .and(night ? near.or(windowLights.greaterThan(0)) : near),
        () => {
          const { entry, small, half, centre, left, right, sill, head } =
            windowShape({ seed, style, postwar, bay: floor(bay), level });

          const pane = band(x, [left, right], w).mul(band(y, [sill, head], h));

          const fits = step(level.add(1), rows).mul(
            smoothstep(0.2, 0.85, aboveGround)
          );

          // Held before the select below: worked out inside it, the opening's
          // shape is worked out again for the frame.
          const opening = pane.mul(fits).mul(resolved).mul(upright).toVar();

          result.y.assign(select(entry, 0, opening));

          if (glass) {
            If(near, () => {
              // State-house casements have three lights. Wide aluminium
              // sliders have a fixed side pane. Plaster-era frames are dark.
              const thirds = state
                .or(style.equal(OPENINGS.bungalow))
                .and(small.not());

              const offset = select(
                thirds,
                half.div(3),
                select(split, half.mul(0.4), 0)
              );

              const bar = (at: Node<"float">) =>
                band(x, [at.sub(0.011), at.add(0.011)], w);

              const mullion = max(
                bar(centre.sub(offset)),
                bar(centre.add(offset)).mul(select(thirds, 1, 0))
              ).mul(step(0.26, half));

              const rail = select(sash, 0.525, 0.68);

              const transom = band(y, [rail, rail.add(0.02)], h).mul(
                select(
                  postwar,
                  select(state, 1, 0),
                  select(style.equal(OPENINGS.plain), step(sill, 0.29), 1)
                )
              );

              const inner = band(x, [left.add(0.022), right.sub(0.022)], w)
                .mul(band(y, [sill.add(0.026), head.sub(0.022)], h))
                .mul(float(1).sub(max(mullion, transom)));

              const blind = step(
                0.72,
                hash(floor(bay).add(1e5).add(seed.mul(37)).add(level))
              )
                .mul(smoothstep(0.55, 0.57, y))
                .mul(rooms ? roomFade : 1)
                .toVar();

              const clear = inner.mul(mix(1, 0.12, blind));

              const shade = mix(
                select(stucco.or(terrace), 0.055, 0.36),
                select(entry, 0.072, mix(0.032, 0.079, y).add(blind.mul(0.13))),
                inner
              );

              result.w.assign(opening.mul(detail));
              result.x.assign(mix(result.x, shade, result.w));
              result.y.mulAssign(mix(1, clear, detail));
              result.z.assign(select(entry, 0, opening.mul(clear).mul(detail)));
            });
          }
        }
      );

    if (weathered) {
      const wall = upright.greaterThan(0);

      // Reuse the home/office estimate and the window mask. Leave glass,
      // paint on the frames, and all emitted light alone.
      If(
        distance
          .lessThan(FINISH_FADE[1])
          .and(office.not())
          .and(wall.or(normal.y.greaterThan(0.6)))
          .and(result.w.lessThan(1)),
        () => {
          const wear = weathering(
            seed,
            alongWall,
            aboveGround,
            dx,
            dy,
            wall,
            pitched,
            iron.greaterThan(0)
          );

          const amount = finishWeight.mul(float(1).sub(result.w));
          result.x.mulAssign(float(1).add(wear.mul(amount)));
        }
      );
    }

    return result;
  })();

  const surface = settle("vec4", facade);

  // Filled ahead of the colour, not by it: three takes the colour's alpha
  // into the shadow maps' own materials, which would work out the façade.
  const { setupDiffuseColor } = material;

  material.setupDiffuseColor = (builder) => {
    run();
    setupDiffuseColor.call(material, builder);
  };

  material.colorNode = vec3(surface.x);

  if (finishes) {
    material.normalNode = Fn(() => {
      const n = normalViewGeometry.toVar();
      const width = dx.toVar();
      const height = dy.toVar();

      If(distance.lessThan(FINISH_FADE[1]), () => {
        const tilt = vec2(0).toVar();

        If(upright.greaterThan(0).and(tower.not()), () => {
          const profile = cladding(seed, kind, alongWall, up, width, height);

          tilt.assign(profile.mul(upright).mul(float(1).sub(surface.w)));
        }).ElseIf(pitched.and(iron.greaterThan(0)), () => {
          tilt.x.assign(ironSlope(alongWall, width));
        });

        // The snapped profile direction can be slightly off the ridge.
        // Project the tilt onto the actual face before lighting it.
        const offset = vec3(
          tangent.x.mul(tilt.x),
          tilt.y,
          tangent.y.mul(tilt.x)
        );

        const slope = offset.sub(normal.mul(dot(offset, normal)));
        n.assign(
          normal
            .add(slope.mul(finishWeight))
            .transformNormalByViewMatrix(cameraViewMatrix)
        );
      });

      return n;
    })();
  }

  if (glass) material.roughnessNode = mix(WALL_ROUGHNESS, 0.28, surface.z);

  // Busier at street level: shops, lobbies, front rooms.
  const street = mix(STREET_BUSIER, 1, step(0.5, abs(level)));
  const usual = windowShare(seed, street);

  const id = windowChance(seed, floor(bay), level);

  const lampBay = dot(p.xz, across)
    .div(max(across.length(), 1e-4))
    .div(LAMP_SPACING);

  // Uplights along a landmark's walls, each a pool of light spreading as it
  // climbs. Far off, where the pools blur together, their average.
  const uplights = LAMP_SPACING / UPLIGHT_SPACING;
  const along = lampBay.mul(uplights);

  const spread = aboveGround.mul(UPLIGHT_SPREAD).add(UPLIGHT_WIDTH);
  const offset = fract(along).sub(0.5).mul(UPLIGHT_SPACING).div(spread);

  /** Their light on the wall, a pixel `footprint` of the way between them. */
  const uplit = (
    { flood, reach }: { flood: any; reach: any },
    footprint: Node<"float">
  ) =>
    flood
      .mul(
        mix(
          exp(offset.mul(offset).negate()),
          min(spread.mul(Math.sqrt(Math.PI) / UPLIGHT_SPACING), 1),
          smoothstep(0.15, 0.4, footprint)
        )
      )
      .mul(exp(max(aboveGround, 0).div(reach).negate()))
      .mul(upright);

  // Floodlights come on at dusk, ahead of most windows. By day none of it
  // shows, so it's skipped: about 0.45 ms at 2160x1350 on an M1. The branch
  // is on a uniform, so the derivatives above may sit inside it.
  material.emissiveNode = Fn(() => {
    const emitted = vec3(0).toVar();
    const transmission = float(1).toVar();

    // The same luminance cube as the vehicles, with explicit mip level
    // for a sample inside a non-uniform branch. Keep it out of shadowing.
    if (glass) {
      If(surface.z.greaterThan(0).and(windowLights.lessThan(1)), () => {
        // Use the flat pane normal so sampling the sky never evaluates
        // the cladding profile a second time on glass.
        const reflection = positionViewDirection
          .negate()
          .reflect(normalViewGeometry)
          .transformDirection(cameraWorldMatrix);

        const sky = rendererNode(
          (renderer) =>
            cubeTexture(vehicleSkyFor(renderer).texture, reflection, float(1)).r
        );

        const grazing = float(1)
          .sub(normalViewGeometry.dot(positionViewDirection).saturate())
          .pow(4);

        const strength = mix(0.16, 0.42, grazing)
          .mul(surface.z)
          .mul(float(1).sub(windowLights));

        emitted.assign(vec3(sky.mul(SKY_RANGE).mul(strength)));
      });
    }

    if (rooms) {
      const pixel = max(dx, dy).toVar();
      If(distance.lessThan(ROOM_FADE[1]).and(surface.z.greaterThan(0)), () => {
        const uv = select(
          mapped,
          panel.xy,
          select(tower, vec2(x, y), vec2(float(1).sub(x), y))
        );

        // Follow civil twilight, then the local occupancy curve as the
        // last rooms settle for the night. No per-window clock updates.
        const late = float(1).sub(smoothstep(0.07, 0.22, windowsLit));
        const privacy = windowLights.mul(mix(0.75, 1, late));
        const shade = interior(rooms, uv, id, office, privacy, pixel).toVar();
        const weight = float(1).sub(roomFade);
        // Reflected daylight over dim rooms. Keep unoccupied rooms dark
        // at night and fade to the city's near-white lights at distance.
        emitted.addAssign(
          vec3(
            shade
              .mul(0.065)
              .mul(surface.z)
              .mul(weight)
              .mul(float(1).sub(windowLights))
          )
        );
        transmission.assign(mix(1, shade.mul(1.28), weight));
      });
    }

    if (!night) return emitted;

    If(windowLights.greaterThan(0), () => {
      // The derivatives before anything that goes by the pixel.
      const lampStep = fwidth(lampBay).toVar();
      const high = fwidth(aboveGround).toVar();
      const flood = float(0).toVar();
      // The crown, wall and window all read the same landmark texel.
      const hero = floodlights?.lookup(p);

      // Only on walls, and each only where there's some to work out: roofs
      // and blank wall are most of the city, and dark.
      If(upright.greaterThan(0), () => {
        If(windowless.greaterThan(0.5), () => {
          emitted.addAssign(
            lampsAt({ seed, bay: lampBay, aboveGround }, lampStep, high)
              .mul(upright)
              .mul(WINDOW_BRIGHTNESS)
          );
        }).ElseIf(surface.y.greaterThan(0), () => {
          const share = hero
            ? max(usual, min(hero.windows.mul(street), 1))
            : usual;

          const lit = step(id, share.mul(windowLights));
          const windows = windowLight(id).mul(lit).mul(surface.y);
          emitted.addAssign(
            (rooms ? windows.mul(transmission) : windows).mul(WINDOW_BRIGHTNESS)
          );
        });

        if (hero)
          If(hero.flood.greaterThan(0), () => {
            flood.assign(uplit(hero, lampStep.mul(uplights)));
          });
      }).Else(() => {
        if (hero) flood.assign(hero.crown.mul(roof));
      });

      if (hero)
        emitted.addAssign(
          WARM.mul(albedo)
            .mul(flood)
            .mul(smoothstep(0, 0.2, windowLights))
        );
    });

    return finish ? emitted : emitted.add(spill());
  })();

  return occlude(material);
}
