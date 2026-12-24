import { city } from "../../../city";
import {
  DataTexture,
  LinearFilter,
  RedFormat,
  RepeatWrapping,
  Vector2,
} from "three/webgpu";
import {
  If,
  abs,
  float,
  max,
  mix,
  smoothstep,
  texture,
  uniform,
  vec2,
} from "three/tsl";
import { perRenderer } from "../rendererResources";
import { shaderHash } from "../shaderHash";
import { switchedOff } from "../stats";
import { windVector, type Conditions } from "../weather";

const saturate = (v: number) => Math.min(1, Math.max(0, v));

// No observations of individual banks. Restrict the automatic estimate to
// humid, low-visibility conditions. The URL presets are independent of METAR.
export function fogStrength(
  { visibility, humidity, wind, precipitation }: Conditions,
  preset: string | null
) {
  if (preset === "sea") return [1, 0];

  if (preset === "valley") return [0, 1];

  if (preset === "both") return [1, 1];

  if (preset === "off" || precipitation > 0.3) return [0, 0];

  const wet =
    saturate((humidity - 0.9) * 12.5) * saturate((9000 - visibility) / 6000);

  return [
    wet * saturate((12 - wind.speed) / 7),
    wet * saturate((5 - wind.speed) / 3),
  ];
}

export const fogBanksFor = perRenderer(
  () => {
    const noise = new DataTexture(
      Uint8Array.from({ length: 128 * 128 }, (_, i) => shaderHash(i) * 255),
      128,
      128,
      RedFormat
    );

    noise.magFilter = noise.minFilter = LinearFilter;
    noise.wrapS = noise.wrapT = RepeatWrapping;
    noise.needsUpdate = true;
    const density = uniform(new Vector2());
    const origin = uniform(new Vector2());
    const drift = uniform(new Vector2());
    const velocity = new Vector2();
    const axis = uniform(new Vector2(1, 0));

    return {
      noise,
      axis,
      detailed: !switchedOff("fogdetail"),
      density,
      origin,
      drift,
      set(conditions: Conditions, [east, north]: number[], hidden: boolean) {
        const preset = new URLSearchParams(location.search).get("fog");
        const [sea, valley] = fogStrength(conditions, preset);

        if (!city.fog || hidden || switchedOff("fogbanks"))
          density.value.set(0, 0);
        else density.value.set(sea, valley);

        // Relative to the middle of Wellington Harbour, x east, z south.
        if (city.fog)
          origin.value.set(
            east - city.fog.origin[0],
            city.fog.origin[1] - north
          );

        const [dx, dz] = windVector(
          conditions.wind.speed,
          conditions.wind.direction
        );

        velocity.set(dx, dz);

        if (velocity.lengthSq() > 0.01) axis.value.copy(velocity).normalize();
        else axis.value.set(1, 0);
      },
      advance(dt: number) {
        if (density.value.lengthSq())
          drift.value.addScaledVector(velocity, Math.min(dt, 0.25) * 0.55);
      },
    };
  },
  ({ noise }) => noise.dispose()
);

// Integrate the fraction of a depth interval inside each bank, including
// a soft lid. Even a steep ray crossing the entire layer in one step keeps
// its optical thickness. First opaque depth clips terrain at composition.
export function fogOpticalDepth(
  banks: ReturnType<typeof fogBanksFor>,
  p,
  rise,
  length,
  footprint
) {
  const { noise, density, origin, drift } = banks;
  const tau = float(0).toVar();
  const half = abs(rise).mul(length).mul(0.5);
  // As a froxel becomes taller than the bank's soft edge, average
  // coverage over its vertical footprint as well as the depth interval.
  const extent = max(half, banks.detailed ? max(9, footprint) : 14);
  const ceiling = banks.detailed ? 178 : 150;
  If(
    p.y.sub(extent).lessThan(ceiling).and(p.y.add(extent).greaterThan(0)),
    () => {
      const q = p.xz.add(origin).toVar();
      const wind = q.sub(drift);
      // Rotate the noise grid so its rows do not line up with the harbour.
      const moved = vec2(wind.dot(vec2(0.8, 0.6)), wind.dot(vec2(-0.6, 0.8)));

      const sample = (scale: number) =>
        texture(noise, moved.div(128 * scale)).level(float(0)).r;

      // Coherent lobes hundreds of metres across, with channels and ragged
      // banks stretched downwind. Advect the wisps slightly faster than the
      // body and shear them with height. Suppress detail narrower than the
      // integration interval so distant banks do not crawl on a dolly.
      const mass = sample(540).toVar();
      const field = mix(mass, sample(125), 0.27).toVar();
      const curl = float(0).toVar();

      if (banks.detailed) {
        const axis = banks.axis;
        const offset = wind.sub(drift.mul(0.22));

        const rotated = vec2(
          offset.dot(axis),
          offset.dot(vec2(axis.y.negate(), axis.x))
        );

        const stretched = rotated.add(
          vec2(p.y.mul(0.8), mass.sub(0.5).mul(290).add(p.y.mul(0.45)))
        );

        const streak = (x: number, y: number) =>
          texture(noise, stretched.div(vec2(128 * x, 128 * y)))
            .level(float(0))
            .r.sub(0.5);

        curl.assign(
          streak(360, 86).mul(smoothstep(140, 520, length).oneMinus())
        );
        If(length.lessThan(135), () => {
          curl.addAssign(
            streak(86, 26)
              .mul(0.5)
              .mul(smoothstep(30, 135, length).oneMinus())
          );
        });
        // Broad gaps remain legible from the hills, where the finer
        // filaments fall below the sampling rate.
        const eddy = streak(910, 310);
        field.assign(field.add(eddy.mul(0.56)).add(curl.mul(0.46)).saturate());
      }

      if (!city.fog) return;
      const { sea: bay, valley: band } = city.fog;

      const harbour = smoothstep(...bay.width, abs(q.x.sub(q.y.mul(bay.skew))))
        .oneMinus()
        .mul(smoothstep(...bay.start, q.y))
        .mul(density.x);

      const local = q.sub(vec2(...band.offset));
      const [dx, dz] = band.axis;

      const valley = smoothstep(...band.width, abs(local.dot(vec2(-dz, dx))))
        .oneMinus()
        .mul(smoothstep(...band.start, local.dot(vec2(dx, dz))))
        .mul(density.y);

      const below = (height) =>
        height.sub(p.y).div(extent.mul(2)).add(0.5).saturate();

      const floor = below(float(0));

      const layer = (base: number, depth: number) => {
        const lid = banks.detailed
          ? field.mul(depth + 20).add(base - 9)
          : field.mul(depth).add(base);

        if (!banks.detailed) return below(lid).sub(floor);
        // A dense low layer, then broken tendrils above it. Integrate both
        // boundaries rather than testing just the midpoint of a long step.
        const core = below(lid.mul(0.78)).sub(floor);
        const fringe = below(lid.add(curl.mul(26)).add(11)).sub(floor);

        return mix(core, fringe, 0.42);
      };

      const sea = layer(18, 56).mul(harbour);
      const land = layer(56, 72).mul(valley);
      tau.assign(
        max(sea, land)
          .mul(
            banks.detailed
              ? smoothstep(0.22, 0.71, field).mul(1.18)
              : smoothstep(0.12, 0.75, field)
          )
          .mul(length)
          .mul(0.0026)
      );
    }
  );

  return tau;
}
