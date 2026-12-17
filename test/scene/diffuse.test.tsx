// @vitest-environment happy-dom
import ReactThreeTestRenderer from "@react-three/test-renderer";
import { LightProbe, type SphericalHarmonics3, Vector3 } from "three/webgpu";
import { expect, it, vi } from "vitest";
import { skylightFor } from "../../src/components/scene/environment";
import { skyFor } from "../../src/components/scene/lighting/daylight";
import {
  diffuseSky,
  fitDiffuse,
  sampleDome,
} from "../../src/components/scene/lighting/diffuse";
import {
  PreviewLights,
  previewLighting,
} from "../../src/components/scene/lighting/PreviewLights";
import { SkyProbe } from "../../src/components/scene/lighting/skyProbe";
import { nightFor } from "../../src/components/scene/lighting/snapshot";
import { ModelBuilder } from "../../src/components/scene/models/builder";
import { bakePlant } from "../../src/components/scene/vegetation/cards";
import { wetlandGrass } from "../../src/components/scene/vegetation/wetlandGrass";

const up = new Vector3(0, 1, 0);
const down = new Vector3(0, -1, 0);
const north = new Vector3(0, 0, -1);
const east = new Vector3(1, 0, 0);
const out = new Vector3();

function read(probe: SphericalHarmonics3, normal: Vector3) {
  return probe.getIrradianceAt(normal, out).x;
}

it("integrates a uniform sky against the analytic cosine integral", () => {
  const dome = sampleDome(0, () => 1);

  expect(dome.up).toBeCloseTo(Math.PI, 10);
  expect(dome.irradiance(down)).toBe(0);

  for (const normal of [north, east, new Vector3(3, 4, 0).normalize()]) {
    const exact = (Math.PI * (1 + normal.y)) / 2;

    expect(Math.abs(dome.irradiance(normal) - exact)).toBeLessThan(0.01);
  }
});

it("rotates the sky clockwise from north while retaining mirror symmetry", () => {
  const lighting = previewLighting("low");

  function at(azimuth: number) {
    return fitDiffuse(
      diffuseSky({ ...lighting, sun: { ...lighting.sun, azimuth } })
    );
  }

  const a = at(0);
  const b = at(90);

  expect(read(a, north)).toBeGreaterThan(read(a, east));
  expect(read(a, east)).toBeCloseTo(read(a, east.clone().negate()), 6);
  // Three rounds the SH basis and cosine factors to six decimals.
  expect(read(a, north)).toBeCloseTo(read(b, east), 5);
  expect(read(a, east)).toBeCloseTo(read(b, north), 5);
  expect(read(at(359.999), north)).toBeCloseTo(read(a, north), 6);
});

// Fibonacci sampling over the entire sphere. Errors are relative to the
// calibrated upward irradiance, including when testing backlit normals.
it.each(["noon", "low", "overcast"] as const)(
  "fits the %s sky without adding energy",
  (preset) => {
    const sky = diffuseSky(previewLighting(preset));
    const first = fitDiffuse(sky, 1);
    const second = fitDiffuse(sky);
    const count = 1024;

    let hemisphereError = 0,
      firstError = 0,
      secondError = 0,
      max = 0,
      bias = 0;

    for (const probe of [first, second]) {
      expect(read(probe, up)).toBeCloseTo(sky.skylight, 9);
      expect(read(probe, down)).toBeCloseTo(sky.skylight * 0.35, 9);
    }

    for (let i = 0; i < count; i++) {
      const y = (2 * (i + 0.5)) / count - 1;
      const r = Math.sqrt(1 - y * y);
      const angle = i * Math.PI * (3 - Math.sqrt(5));
      const n = new Vector3(r * Math.sin(angle), y, r * Math.cos(angle));
      const reference = sky.irradiance(n);
      const a = read(first, n);
      const b = read(second, n);

      expect(Math.min(a, b)).toBeGreaterThanOrEqual(0);
      const error = (b - reference) / sky.skylight;

      hemisphereError += (0.675 + 0.325 * y - reference / sky.skylight) ** 2;
      firstError += ((a - reference) / sky.skylight) ** 2;
      secondError += error ** 2;
      max = Math.max(max, Math.abs(error));
      bias += error;
    }

    expect(Math.abs(bias / count)).toBeLessThan(0.0001);
    expect(max).toBeLessThan(0.08);
    expect(Math.sqrt(secondError / count)).toBeLessThan(0.035);

    if (preset === "overcast") {
      expect(max).toBeLessThan(1e-8);
      expect(read(second, east)).toBeCloseTo(read(second, north), 9);
    } else {
      expect(firstError).toBeLessThan(hemisphereError);
      expect(secondError).toBeLessThan(firstError / 16);
    }
  }
);

it("fades directional contrast through broken cloud and twilight into the night fill", () => {
  function at(altitude: number, cover = 0) {
    const night = nightFor(altitude);

    const sky = skyFor(altitude, Math.log(20) / 30000, 900, [
      { cover, passes: 0.3 },
    ]);

    const sun = { altitude, azimuth: 90 };
    const skylight = skylightFor(cover, 1 - night, sky.under);

    return fitDiffuse(diffuseSky({ sky, sun, night, skylight }));
  }

  const difference = (probe: SphericalHarmonics3) =>
    (read(probe, east) - read(probe, north)) / read(probe, up);

  expect(difference(at(8, 0.5))).toBeLessThan(difference(at(8)));
  expect(difference(at(8, 0.9999))).toBeCloseTo(0, 3);
  expect(read(at(-0.0001), east)).toBeCloseTo(read(at(0.0001), east), 3);
  expect(read(at(-5.9999), east)).toBeCloseTo(read(at(-6), east), 6);
  expect(difference(at(-12))).toBeCloseTo(0, 9);
  expect(read(at(-12), down)).toBeCloseTo(0.55 * 0.35, 9);
});

it("relights a tilted mesh and its baked plant normal with the same probe", () => {
  const blade = new ModelBuilder();

  blade.quad(
    [0, 0, 0],
    [-0.4, 0.85, -0.35],
    [-0.4, 0.85, 0.35],
    [0.4, 0.25, 0.35],
    [0.4, 0.25, -0.35]
  );
  const mesh = blade.build();
  const normal = new Vector3().fromBufferAttribute(mesh.attributes.normal, 0);
  const atlas = bakePlant(mesh, wetlandGrass);
  mesh.dispose();

  // octCard decodes X and Z from premultiplied bytes, then recovers Y.
  const alpha = atlas.findIndex((value, i) => i % 4 === 3 && value === 255);
  expect(alpha).toBeGreaterThan(0);
  const x = (2 * atlas[alpha - 2]) / atlas[alpha] - 1;
  const z = (2 * atlas[alpha - 1]) / atlas[alpha] - 1;
  const card = new Vector3(x, Math.sqrt(Math.max(0, 1 - x * x - z * z)), z);

  for (const preset of ["noon", "low", "overcast"] as const) {
    const sky = diffuseSky(previewLighting(preset));
    const probe = fitDiffuse(sky);

    expect(Math.abs(read(probe, normal) - read(probe, card))).toBeLessThan(
      0.005 * sky.skylight
    );
  }
});

it("defaults to the probe in the preview and keeps just one direct light", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const root = await ReactThreeTestRenderer.create(<PreviewLights />);

  try {
    const lights = () => root.scene.children.map((child) => child.instance);

    const kinds = () =>
      lights()
        .map((light) => light.type)
        .sort();

    expect(kinds()).toEqual(["DirectionalLight", "LightProbe"]);
    await root.update(
      <PreviewLights mode="directional" sky="low" azimuth={0} />
    );
    expect(kinds()).toEqual(["DirectionalLight", "LightProbe"]);
    const probe = lights().find((light) => light instanceof LightProbe);

    if (!(probe instanceof LightProbe)) throw Error("Missing preview probe");
    const wall = read(probe.sh, north);

    await root.update(
      <PreviewLights mode="directional" sky="low" azimuth={90} />
    );
    expect(lights()).toContain(probe);
    expect(read(probe.sh, north)).toBeLessThan(wall);
    expect(read(probe.sh, east)).toBeCloseTo(wall, 5);
    await root.update(<PreviewLights mode="hemisphere" sky="overcast" />);
    expect(kinds()).toEqual(["DirectionalLight", "HemisphereLight"]);
    await root.update(<PreviewLights mode="studio" />);
    expect(kinds()).toEqual(["DirectionalLight", "HemisphereLight"]);
  } finally {
    await root.unmount();
    vi.unstubAllGlobals();
  }
});

it("preserves Three's sky irradiance when packing the nine grey coefficients", () => {
  const light = new SkyProbe();
  const low = previewLighting("low");

  for (const sky of [
    low,
    { ...low, night: 1 },
    previewLighting("overcast"),
    previewLighting("noon"),
  ]) {
    const diffuse = diffuseSky(sky);
    const sh = fitDiffuse(diffuse);
    light.setSky(diffuse);
    const { x: lx, y: ly, z: lz, w: base } = light.linear.value;
    const { x: xx, y: yy, z: zz, w: active } = light.diagonal.value;
    const { x: xy, y: yz, z: xz } = light.cross.value;
    expect(active).toBe(Number(!!diffuse.dome));

    for (const normal of [
      up,
      down,
      north,
      east,
      new Vector3(-3, 4, 5).normalize(),
      new Vector3(3, -2, 1).normalize(),
    ]) {
      const { x, y, z } = normal;

      const directional =
        x * lx +
        z * lz +
        x * (x * xx + y * xy) +
        y * (y * yy + z * yz) +
        z * (z * zz + x * xz);

      expect(base + y * ly + active * directional).toBeCloseTo(
        read(sh, normal),
        9
      );
    }
  }
});
