import type { CubeTexture, Node } from "three/webgpu";
import {
  abs,
  cameraPosition,
  cubeTexture,
  dot,
  float,
  hash,
  log2,
  min,
  mix,
  normalWorldGeometry,
  positionWorld,
  select,
  sign,
  sin,
  smoothstep,
  step,
  vec2,
  vec3,
} from "three/tsl";

type Scalar = Node<"float">;

// The pane sits in the front face (z = -1) of a unit half-extent box.
// Project the eye ray onto the first side, floor, ceiling or back wall.
// No ray march. Use the geometric normal so cladding never bends a ray.
export function interior(
  map: CubeTexture,
  uv: Node<"vec2">,
  id: Scalar,
  office: Node<"bool">,
  night: Scalar,
  pixel: Scalar
) {
  const variant = hash(id.mul(1e6).add(23)).toVar();
  const depth = mix(0.84, 1.42, variant);
  const pane = uv.sub(0.5).mul(vec2(1.3, 1.24));
  const normal = normalWorldGeometry;
  const view = positionWorld.sub(cameraPosition);
  const right = vec2(normal.z, normal.x.negate());

  const ray = vec3(
    dot(view.xz, right),
    view.y,
    dot(view, normal).negate().div(depth)
  ).toVar();

  const origin = vec3(pane, -1);

  const exit = float(1)
    .sub(origin.mul(sign(ray)))
    .div(abs(ray).max(0.0001));

  const hit = origin.add(ray.mul(min(exit.x, min(exit.y, exit.z))));
  // Explicit mip inside the glass branch. A channel holds the whole room.
  const level = log2(pixel.mul(48).max(1));
  const rooms = cubeTexture(map, hit, level).toVar();
  const pair = select(office, rooms.ba, rooms.rg);
  const room = mix(pair.x, pair.y, step(0.5, variant)).toVar();

  // The covering stays on the pane as the view through it moves.
  const choice = hash(id.mul(1e6).add(41)).toVar();
  const draw = hash(id.mul(1e6).add(47)).toVar();
  const fine = float(1).sub(smoothstep(0.018, 0.048, pixel));
  const folds = sin(uv.x.mul(88).add(variant.mul(6))).mul(fine);
  const gap = mix(0.39, 0.09, night).mul(draw);
  const net = smoothstep(gap, gap.add(0.018), abs(uv.x.sub(0.5)));
  const curtain = mix(room, folds.mul(0.105).add(0.53), net.mul(0.68));

  // Offices shade the sun during working hours. Homes close up at dusk.
  const privacy = select(office, float(1).sub(night), night);
  const drop = draw.mul(0.65).add(privacy.mul(0.35));
  const lowered = smoothstep(0, 0.018, uv.y.add(drop).sub(1));
  const slat = sin(uv.y.mul(20 * Math.PI * 2)).mul(fine);
  const blind = mix(room, slat.mul(0.17).add(0.32), lowered.mul(0.86));

  return select(
    choice.lessThan(select(office, 0.74, 0.23)),
    blind,
    select(choice.lessThan(select(office, 0.78, 0.75)), curtain, room)
  );
}
