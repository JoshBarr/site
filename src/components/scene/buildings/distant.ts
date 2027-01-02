import {
  Fn,
  If,
  abs,
  dFdx,
  dFdy,
  dot,
  float,
  floor,
  fract,
  fwidth,
  hash,
  max,
  mix,
  normalWorldGeometry,
  positionWorld,
  select,
  sign,
  smoothstep,
  step,
  vec2,
  vec3,
} from "three/tsl";
import { withFarShadows } from "../environment";
import { lightPlainly } from "../lighting/matte";
import type { WindowAtlas } from "./windowAtlas";
import { WALL as LAYOUT_WALL, wallOpening } from "./windowAtlas";
import {
  BAY,
  LAMP_AVERAGE,
  LAMP_SPACING,
  STREET_BUSIER,
  UNRESOLVED,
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
} from "./wall";
import {
  farIron,
  ironFinish,
  ironShines,
  ironSpread,
  isRibbed,
  shineIron,
  underMetal,
} from "./iron";
import { DARK_BUILDINGS, LATER_ROWS, OCCUPANCY_OFFSET, STOREY } from "./seed";

// Buildings too far off to see a window's frame or its glass: their greys,
// and by night their lights (see shadeFor in ./material.ts for how far).

/** Their greys, and what a shade adds to them. By the Moon, no iron shines. */
function createGreyWalls(moonlit = false) {
  const { settle, run } = createSettled();
  const material = createWallMaterial();
  const wall = wallOf();
  const seed = settle("float", wall.parts.seed);
  const windowless = settle("float", wall.parts.windowless);

  const albedo = settle(
    "float",
    greyOf({ ...wall.parts, seed }, wall.aboveGround).albedo
  );

  const shines = ironShines() && !moonlit;
  const { kind, ...roof } = farIron(wall.profile);
  const steel = settle("bool", roof.iron);
  const finish = ironFinish(seed, wall.parts.roofTone);
  const bare = settle("float", finish.bare);

  const { setupDiffuseColor } = material;

  material.setupDiffuseColor = (builder) => {
    run();
    setupDiffuseColor.call(material, builder);
  };

  material.colorNode = vec3(
    shines ? albedo.mul(select(steel, underMetal(bare), 1)) : albedo
  );

  const sheen = shines
    ? shineIron(material, {
        iron: steel,
        grey: albedo,
        bare,
        rough: settle("float", finish.rough),
        spread: ironSpread(isRibbed(seed, windowless, kind)),
        across: roof.across,
      })
    : float(0);

  return { ...wall, material, seed, windowless, sheen };
}

/**
 * A building with nothing on its walls: only its greys, and by night the
 * even glow of a blank wall's lamps. What the distant shade comes to with no
 * window lit, for a fifth of the code.
 */
export function createBareMaterial() {
  const { material, windowless, sheen } = createGreyWalls();

  material.emissiveNode = WARM.mul(
    windowLights
      .mul(windowless)
      .mul(uprightness(normalWorldGeometry))
      .mul(LAMP_AVERAGE * WINDOW_BRIGHTNESS)
  ).add(sheen);

  return occlude(material);
}

/**
 * A building by night, with the windows that have a light on and no others:
 * it's known whether one does before anything's worked out of its shape, or
 * read of it from the `atlas`. Most don't, and this has 0.4–0.5 ms less to do
 * than the full shader with its frames and its glass left out (an M1 at
 * 2880x1408).
 *
 * `moonlit` is without the light's highlight, and in shadow by the maps of the
 * hills and the buildings alone: 0.3 to 0.5 ms less of a night's frame there
 * (2026-12-27), and the picture is under a tenth of a level different. Not while the sun's
 * up, which glints off far walls until it sets.
 */
export function createDistantMaterial(atlas?: WindowAtlas, moonlit = false) {
  const { material, seed, windowless, aboveGround, up, profile, ends, sheen } =
    createGreyWalls(moonlit);

  material.emissiveNode = Fn(() => {
    const emitted = vec3(sheen).toVar();
    const p = positionWorld;
    const normal = normalWorldGeometry;
    const upright = uprightness(normal).toVar();
    const across = vec2(normal.z.negate(), normal.x).toVar();

    // The wall's direction, to the nearest eighth of a turn, as the bays
    // are counted along (see the full shader).
    const axis = sign(across)
      .mul(step(abs(across.yx).mul(Math.SQRT2 - 1), abs(across)))
      .toVar();

    const tangent = axis
      .mul(mix(1, Math.SQRT1_2, abs(axis.x.mul(axis.y))))
      .toVar();

    // Every derivative before anything that goes by the pixel.
    const w = vec2(dot(dFdx(p.xz), tangent), dot(dFdy(p.xz), tangent))
      .length()
      .max(0.001)
      .div(BAY)
      .toVar();

    const h = fwidth(up).max(0.001).div(STOREY).toVar();
    const footprint = fwidth(ends.xy).max(0.001).toVar();

    const lampBay = dot(p.xz, across)
      .div(max(across.length(), 1e-4))
      .div(LAMP_SPACING)
      .toVar();

    const lampStep = fwidth(lampBay).toVar();
    const high = fwidth(aboveGround).toVar();
    const size = max(w, h).toVar();

    /** Light from a window of this chance, `coverage` of the pixel. */
    const shine = (chance: any, coverage: any) =>
      emitted.assign(
        windowLight(chance)
          .mul(coverage)
          .mul(float(1).sub(smoothstep(UNRESOLVED[0], UNRESOLVED[1], size)))
          .mul(WINDOW_BRIGHTNESS)
      );

    const windows = (occupied) => {
      const packed = profile.toVar();
      const face = packed.mod(256).toVar();

      /** Mapped windows are one lot, whichever storey they're on. */
      const mapped = float(0);

      // Layout walls test up to seven candidates. The same building and
      // ground-floor threshold applies to every one of them.
      const mappedLimit = () =>
        windowShare(seed, float(STREET_BUSIER), occupied).mul(windowLights);

      /** Whether a window's lit, on this storey. */
      const isLit = (chance: any, level: any) =>
        chance.lessThanEqual(
          windowShare(
            seed,
            mix(STREET_BUSIER, 1, step(0.5, abs(level))),
            occupied
          ).mul(windowLights)
        );

      If(face.lessThan(208), () => {
        const postwar = face.greaterThanEqual(LATER_ROWS).toVar();
        const rows = select(postwar, face.sub(LATER_ROWS), face);

        const style = floor(packed.div(2048))
          .mod(4)
          .add(select(postwar, 4, 0))
          .toVar();

        const storey = storeyAt(up, packed, style, postwar).toVar();
        const level = floor(storey).toVar();
        const along = bayAlong(ends, axis).toVar();
        const bay = floor(along).toVar();
        const chance = windowChance(seed, bay, level).toVar();

        // Down a slope a wall goes on below its lowest storey, -1 and on, but
        // one with no rows has no windows there either.
        const windowed = rows.greaterThan(0).and(level.lessThan(rows));

        If(windowed.and(isLit(chance, level)), () => {
          const { entry, left, right, sill, head } = windowShape({
            seed,
            style,
            postwar,
            bay,
            level,
          });

          const pane = band(fract(along), [left, right], w).mul(
            band(fract(storey), [sill, head], h)
          );

          shine(
            chance,
            select(entry, 0, pane)
              .mul(smoothstep(0.2, 0.85, aboveGround))
              .mul(upright)
          );
        });
      })
        .ElseIf(isTower(face), () => {
          const level = floor(ends.y).toVar();
          const chance = windowChance(seed, floor(ends.x), level).toVar();

          If(isLit(chance, level), () => {
            shine(
              chance,
              towerOpening(face, fract(ends.x), fract(ends.y), footprint)
            );
          });
        })
        .ElseIf(
          face
            .greaterThanEqual(LAYOUT_WALL)
            .and(face.lessThan(LAYOUT_WALL + 8)),
          () => {
            if (!atlas) return;

            const limit = mappedLimit().toVar();
            const chance = float(0).toVar();

            const opening = wallOpening(
              atlas.map,
              true,
              packed,
              ends,
              (pane) => {
                chance.assign(windowChance(seed, pane, mapped));

                return chance.lessThanEqual(limit);
              }
            ).toVar();

            // Nothing there (0), or a door (208).
            If(opening.w.greaterThan(208), () => {
              shine(chance, 1);
            });
          }
        )
        .ElseIf(
          // A pane of its own, but for the doors and the frames.
          face
            .equal(254)
            .or(face.equal(244))
            .or(face.greaterThan(208).and(face.lessThan(224))),
          () => {
            const chance = windowChance(seed, ends.z.round(), mapped).toVar();

            If(chance.lessThanEqual(mappedLimit()), () => {
              shine(chance, 1);
            });
          }
        );
    };

    If(windowLights.greaterThan(0).and(upright.greaterThan(0)), () => {
      If(windowless.greaterThan(0.5), () => {
        emitted.assign(
          lampsAt({ seed, bay: lampBay, aboveGround }, lampStep, high)
            .mul(upright)
            .mul(WINDOW_BRIGHTNESS)
        );
      }).ElseIf(size.lessThan(UNRESOLVED[1]), () => {
        const occupied = hash(seed.add(OCCUPANCY_OFFSET)).toVar();
        If(occupied.greaterThanEqual(DARK_BUILDINGS), () => windows(occupied));
      });
    });

    return emitted;
  })();

  if (moonlit) {
    lightPlainly(material);
    material.contextNode = withFarShadows();
  }

  return occlude(material);
}
