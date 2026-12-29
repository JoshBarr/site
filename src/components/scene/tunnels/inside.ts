import type { Color, Node } from "three/webgpu";
import {
  Fn,
  If,
  abs,
  attribute,
  cameraPosition,
  cos,
  dot,
  exp,
  float,
  fract,
  max,
  min,
  mix,
  normalWorld,
  normalize,
  positionWorld,
  select,
  smoothstep,
  sqrt,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { skyBrightness } from "../environment";
import { roadColor } from "../traffic/markings";
import {
  ASPHALT,
  BALLAST,
  BALLAST_TOP,
  CONCRETE,
  HALF_GAUGE,
  LAMP_EVERY,
  LAMP_LENGTH,
  LAMP_ROW,
  LAMP_WIDTH,
  RAIL_HALF,
  RAIL_HEAD,
  RISE_ACROSS,
  RISE_UP,
  SLEEPER_HALF,
  SLEEPERS,
  SOFFIT,
} from "./section";

// What a tunnel looks like inside. From outside there's no hole in the hill
// to see one through, so a portal's mouth is a flat face that works out what's
// behind it: each pixel's line of sight is followed on into the bore, to its
// floor, walls or arch.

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

export const lit = mix(LIT_DAY, LIT_NIGHT, night);

/** How much of the lamps' light there is, `along` m into a bore. */
export const lamplight = (along: Node<"float">) =>
  mix(
    BETWEEN_LAMPS,
    1,
    cos(
      along
        .div(LAMP_EVERY)
        .sub(0.5)
        .mul(2 * Math.PI)
    )
      .mul(0.5)
      .add(0.5)
  );

/** And seen from the daylight outside, where the eye's not used to the dark. */
export const FROM_OUTSIDE = 0.36;

/** A railway tunnel's lamps are for walking it by. */
const RAIL_LAMPS = 0.3;

/** Daylight in the mouth, as a share of a face's tone, and how far in it gets, m. */
const DAYLIGHT = 0.24;
const DAYLIGHT_IN = 6;

/** The lamps' light gives out over about this far, bends and all, m. */
const OUT_OF_SIGHT = 90;

const LAMP_GLOW = 1.3;

/** Sleepers blur together from this far off, m. */
const SLEEPERS_FROM = 50;
const SLEEPERS_TO = 110;
const SLEEPER_PITCH = 0.65;

/** What a mouth's vertices hold in place of a colour: see geometry.ts. */
const place = attribute<"vec4">("mark", "vec4");
const shape = attribute<"vec3">("color", "vec3");

const grey = ({ r, g, b }: Color) => vec3(r, g, b);

/** A track at `x` m across and `along`, seen from `far` m off. */
function track(x: Node<"float">, along: Node<"float">, far: Node<"float">) {
  const [left, right] = [place.z, place.w];
  // The other's as far past the join as this one is short of it.
  const off = min(abs(x), abs(x.sub(right.sub(left))));
  const blur = far.mul(0.0012);
  const width = blur.add(RAIL_HALF);

  const rail = float(1)
    .sub(smoothstep(width.mul(0.6), width.mul(1.4), abs(off.sub(HALF_GAUGE))))
    .mul(float(RAIL_HALF).div(width));

  const sleeper = smoothstep(
    0.12,
    0.18,
    abs(fract(along.div(SLEEPER_PITCH)).sub(0.5))
  )
    .oneMinus()
    .mul(select(off.lessThan(SLEEPER_HALF), 1, 0))
    .mul(smoothstep(SLEEPERS_FROM, SLEEPERS_TO, far).oneMinus());

  return mix(
    mix(grey(BALLAST), grey(SLEEPERS), sleeper),
    grey(RAIL_HEAD),
    rail
  );
}

/** The light from a tunnel through its mouth. */
export const mouthLight = Fn(() => {
  const into = normalWorld.negate().toVar();
  const ray = normalize(positionWorld.sub(cameraPosition));

  // Across to the right, up, and on in.
  const d = vec3(
    dot(ray.xz, vec2(into.z.negate(), into.x)),
    ray.y,
    max(dot(ray.xz, into.xz), 1e-3)
  ).toVar();

  const [left, right] = [place.z, place.w];
  const [height, lanes, lane] = [shape.x, shape.y, shape.z];
  const rail = lanes.lessThan(-0.5);
  const floor = select(rail, BALLAST_TOP, 0);
  const from = vec2(place.x, max(place.y, floor.add(1e-3))).toVar();

  const middle = right.sub(left).div(2);
  const half = left.add(right).div(2).toVar();

  const rise = min(half.mul(2 * RISE_ACROSS), height.mul(RISE_UP)).toVar();

  const spring = height.sub(rise).toVar();

  const sideways = select(abs(d.x).lessThan(1e-5), 1e-5, d.x);

  const toWall = select(d.x.greaterThan(0), right, left.negate())
    .sub(from.x)
    .div(sideways);

  const toFloor = select(
    d.y.lessThan(-1e-5),
    floor.sub(from.y).div(min(d.y, -1e-5)),
    1e4
  );

  const flat = min(toWall, toFloor).toVar();
  const overhead = from.y.add(d.y.mul(flat)).greaterThan(spring).toVar();

  // The far side of the arch's ellipse.
  const size = vec2(half, rise);
  const p = from.sub(vec2(middle, spring)).div(size);
  const q = d.xy.div(size);
  const a = max(dot(q, q), 1e-8);
  const b = dot(p, q);

  const toArch = sqrt(max(b.mul(b).sub(a.mul(dot(p, p).sub(1))), 0))
    .sub(b)
    .div(a);

  const reach = min(select(overhead, toArch, flat), 1e4).toVar();
  const x = from.x.add(d.x.mul(reach)).toVar();
  const up = from.y.add(d.y.mul(reach)).toVar();
  const along = d.z.mul(reach).toVar();
  const far = positionWorld.distance(cameraPosition).add(reach).toVar();

  const surface = grey(CONCRETE).toVar();

  If(overhead, () => {
    surface.assign(
      mix(grey(CONCRETE), grey(SOFFIT), up.sub(spring).div(rise).clamp(0, 1))
    );
  }).ElseIf(up.lessThan(floor.add(0.02)), () => {
    If(rail, () => {
      surface.assign(track(x, along, far));
    }).Else(() => {
      const kerb = half.sub(lanes.mul(lane).div(2));

      surface.assign(
        select(
          lanes.greaterThan(0.5),
          roadColor(
            vec4(x.add(left).sub(kerb).div(max(lane, 0.1)), along, lanes, 0)
          ),
          grey(ASPHALT)
        )
      );
    });
  });

  // Two rows of them, either side of the crown.
  const across = abs(abs(x.sub(middle)).sub(half.mul(LAMP_ROW)));
  const soft = far.mul(0.0015);
  const wide = max(soft, LAMP_WIDTH / 2);

  const lamp = overhead.and(across.lessThan(wide)).and(
    abs(along.div(LAMP_EVERY).fract().sub(0.5))
      .mul(LAMP_EVERY)
      .lessThan(max(soft, LAMP_LENGTH / 2))
  );

  const strength = select(rail, RAIL_LAMPS, 1).mul(
    exp(along.negate().div(OUT_OF_SIGHT))
  );

  const light = lamplight(along)
    .mul(lit)
    .mul(FROM_OUTSIDE)
    .mul(strength)
    .add(exp(along.negate().div(DAYLIGHT_IN)).mul(DAYLIGHT).mul(skyBrightness));

  return select(
    lamp,
    vec3(LAMP_GLOW)
      .mul(float(LAMP_WIDTH / 2).div(wide))
      .mul(strength),
    surface.mul(light)
  );
});
