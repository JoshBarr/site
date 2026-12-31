import {
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Float32BufferAttribute,
  MeshStandardNodeMaterial,
  SRGBColorSpace,
} from "three/webgpu";
import {
  attribute,
  float,
  frontFacing,
  mod,
  select,
  texture,
  uniform,
  uv,
  vec3,
} from "three/tsl";
import { VERTICAL_SCALE } from "../terrain/scale";
import type { Asphalt } from "./surface";

// Four cells across, two down. Decals, sign faces, steel, a dark housing
// and the two colours of limit line all share one draw per street tile.
function artwork() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  if (!ctx) return new CanvasTexture(canvas);
  ctx.lineJoin = "round";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const ink = "#303030";

  const triangle = (x: number, y: number) => {
    ctx.beginPath();
    ctx.moveTo(x + 14, y + 29);
    ctx.lineTo(x + 242, y + 29);
    ctx.lineTo(x + 128, y + 229);
    ctx.closePath();
    ctx.lineWidth = 19;
    ctx.stroke();
  };

  ctx.strokeStyle = ink;
  triangle(0, 0);
  ctx.fillStyle = "white";
  ctx.fill();
  ctx.fillStyle = "#171717";
  ctx.font = "bold 42px Arial";
  ctx.fillText("GIVE", 128, 65);
  ctx.fillText("WAY", 128, 105, 88);
  ctx.beginPath();

  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4;
    ctx.lineTo(384 + 125 * Math.cos(a), 128 + 125 * Math.sin(a));
  }

  ctx.closePath();
  ctx.fillStyle = ink;
  ctx.fill();
  ctx.strokeStyle = ctx.fillStyle = "white";
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.font = "bold 76px Arial";
  ctx.fillText("STOP", 384, 132, 214);
  triangle(512, 0);
  ctx.save();
  ctx.scale(1, 2.65);
  ctx.font = "bold 112px Arial";
  ctx.fillText("STOP", 896, 50, 243);
  ctx.restore();

  for (const [i, colour] of [
    "#aaaaaa",
    "#171717",
    "#e4e4e4",
    "#cccccc",
  ].entries()) {
    ctx.fillStyle = colour;
    ctx.fillRect(i * 256, 256, 256, 256);
  }

  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;

  return map;
}

export function controlMaterial() {
  const map = artwork();

  const material = new MeshStandardNodeMaterial({
    alphaTest: 0.45,
    side: DoubleSide,
    roughness: 0.78,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -5,
  });

  const sheet = texture(map);
  const sign = uv().x.lessThan(0.5).and(uv().y.greaterThan(0.5));
  // Keep the silhouette on the back of a sign, without mirrored lettering.
  material.colorNode = select(
    sign.and(frontFacing.not()),
    vec3(0.28),
    vec3(sheet.r)
  );
  material.opacityNode = sheet.a;
  const clock = uniform(0);
  const lamp = attribute<"vec2">("lamp", "vec2");
  const cycle = mod(clock.add(lamp.y), 30);

  const active = select(
    cycle.lessThan(12),
    float(1),
    select(cycle.lessThan(14), float(2), float(3))
  );

  const tint = select(
    lamp.x.lessThan(1.5),
    vec3(0.015, 1, 0.28),
    select(lamp.x.lessThan(2.5), vec3(1, 0.43, 0.01), vec3(1, 0.024, 0.008))
  );

  material.emissiveNode = select(
    lamp.x.sub(active).abs().lessThan(0.1),
    tint.mul(3),
    vec3(0)
  );
  material.addEventListener("dispose", () => map.dispose());

  return { material, clock };
}

type Point = [number, number, number];

export function controlGeometry(controls: number[][], surface: Asphalt) {
  const positions: number[] = [],
    uv: number[] = [],
    lamp: number[] = [],
    indices: number[] = [];

  for (const [
    east,
    south,
    level,
    angle,
    width,
    kind,
    phase,
    // Where the post is from the middle of the line, m right and m on, if it
    // isn't just past the line's end (wellington/posts.py). 0 right: no post.
    across = -width / 2 - 0.46,
    ahead = 0,
  ] of controls) {
    const x = east / 10,
      z = south / 10,
      y = level * 0.01 * VERTICAL_SCALE + 0.19;

    const c = Math.cos(angle / 10000),
      s = Math.sin(angle / 10000);

    // Across positive to the driver's right. Signs stand on the left.
    const point = (r: number, a: number, h: number): Point => [
      x - c * r + s * a,
      h,
      z + s * r + c * a,
    ];

    function vertex(p: Point, ink: number, u: number, v: number, lens = 0) {
      positions.push(...p);
      uv.push(
        ((ink % 4) + 0.02 + 0.96 * u) / 4,
        1 - (Math.floor(ink / 4) + 0.02 + 0.96 * v) / 2
      );
      lamp.push(lens, phase);
    }

    function quad(ink: number, a: Point, b: Point, c: Point, d: Point) {
      const i = positions.length / 3;
      vertex(a, ink, 0, 1);
      vertex(b, ink, 1, 1);
      vertex(c, ink, 1, 0);
      vertex(d, ink, 0, 0);
      indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }

    function paint(ink: number, w: number, back: number, front: number) {
      const road = (r: number, a: number) => {
        const p = point(r, a, 0);
        p[1] = surface.height(p[0], p[2], y) + 0.022;

        return p;
      };

      const a = road(-w / 2, back);
      const b = road(w / 2, back);
      const c = road(w / 2, front);
      const d = road(-w / 2, front);

      // A wide limit line can cut through the crown of a sloping
      // junction. Only split solid paint, keeping the symbol UVs intact.
      if (ink >= 6) {
        const midBack = road(0, back);
        const midFront = road(0, front);

        if (
          Math.abs(midBack[1] - (a[1] + b[1]) / 2) > 0.012 ||
          Math.abs(midFront[1] - (c[1] + d[1]) / 2) > 0.012
        ) {
          quad(ink, a, midBack, midFront, d);
          quad(ink, midBack, b, c, midFront);

          return;
        }
      }

      quad(ink, a, b, c, d);
    }

    paint(kind === 1 ? 7 : 6, width - 0.18, -0.17, 0.17);

    if (kind !== 2) paint(kind + 2, 1.88, -4.8, -2.1);

    if (!across) continue;
    const kerb = point(across - Math.sign(across) * 0.54, ahead, 0);
    const base = surface.height(kerb[0], kerb[2], y);

    const at = (r: number, a: number, h: number) =>
      point(across + r, ahead + a, base + h);

    function post(ink: number, w: number, low: number, high: number) {
      const corners = [
        [-w, -w],
        [w, -w],
        [w, w],
        [-w, w],
      ];

      for (let i = 0; i < 4; i++) {
        const [x, z] = corners[i],
          [u, v] = corners[(i + 1) % 4];

        quad(ink, at(x, z, low), at(u, v, low), at(u, v, high), at(x, z, high));
      }
    }

    post(4, 0.05, -0.6, kind === 2 ? 2.93 : 2.03);

    if (kind !== 2) {
      quad(
        kind,
        at(-0.42, -0.06, 1.6),
        at(0.42, -0.06, 1.6),
        at(0.42, -0.06, 2.44),
        at(-0.42, -0.06, 2.44)
      );
      continue;
    }

    post(5, 0.19, 2.89, 3.98);

    for (let lens = 1; lens <= 3; lens++) {
      const i = positions.length / 3;

      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6;
        vertex(
          at(
            0.132 * Math.cos(a),
            -0.205,
            2.77 + lens * 0.33 + 0.132 * Math.sin(a)
          ),
          5,
          0.5,
          0.5,
          lens
        );

        if (k > 1) indices.push(i, i + k - 1, i + k);
      }
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setAttribute("lamp", new Float32BufferAttribute(lamp, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return geometry;
}
