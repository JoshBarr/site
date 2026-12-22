import {
  AnalyticLightNode,
  Light,
  type Node,
  type NodeBuilder,
  SphericalHarmonics3,
  Vector3,
  Vector4,
} from "three/webgpu";
import { Fn, If, normalWorld, uniform, vec3 } from "three/tsl";
import { type diffuseSky, fitDiffuse } from "./diffuse";

/**
 * The sky's light from every side, as spherical harmonics. It's grey, so
 * Three's cosine convolution folds into a scalar polynomial once per sky
 * change. Keep the original SH on the light for inspection and CPU sampling.
 * Not a LightProbe, which Three stopped drawing with in r188.
 */
export class SkyProbe extends Light {
  readonly type = "SkyProbe";
  readonly sh = new SphericalHarmonics3();
  readonly linear = uniform(new Vector4(0, 0, 0, 0));
  readonly diagonal = uniform(new Vector4(0, 0, 0, 0));
  readonly cross = uniform(new Vector3());

  setSky(sky: ReturnType<typeof diffuseSky>) {
    this.sh.copy(fitDiffuse(sky));
    const c = this.sh.coefficients;
    const linear = 2 * 0.511664;
    const mixed = 2 * 0.429043;
    this.linear.value.set(
      c[3].x * linear,
      c[1].x * linear,
      c[2].x * linear,
      c[0].x * 0.886227 - c[6].x * 0.247708
    );
    const diagonal = c[8].x * 0.429043;
    this.cross.value.set(c[4].x * mixed, c[5].x * mixed, c[7].x * mixed);

    // At night and under a closed deck only the vertical term remains.
    // The last component selects this path uniformly across the draw.
    this.diagonal.value.set(
      diagonal,
      -diagonal,
      c[6].x * 0.743125,
      Number(sky.dome !== null)
    );
  }

  irradiance(normal: Node<"vec3">) {
    return Fn(() => {
      const base = this.linear.w.add(normal.y.mul(this.linear.y)).toVar();
      If(this.diagonal.w.greaterThan(0), () => {
        const quadratic = normal
          .mul(this.diagonal.xyz)
          .add(normal.yzx.mul(this.cross));

        base.addAssign(
          normal.xz.dot(this.linear.xz).add(normal.dot(quadratic))
        );
      });

      return base;
    })();
  }
}

class SkyProbeNode extends AnalyticLightNode<SkyProbe> {
  setup(builder: NodeBuilder) {
    // SAFETY: Three establishes the vec3 irradiance accumulator before
    // calling analytic light nodes, as for its own AmbientLightNode.
    const context = builder.context as { irradiance: Node<"vec3"> };
    context.irradiance.addAssign(vec3(this.light!.irradiance(normalWorld)));

    return null;
  }
}

SkyProbe.registerNode<SkyProbe>(SkyProbeNode);
