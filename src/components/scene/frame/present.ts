import {
  Material,
  type Node,
  QuadMesh,
  RenderPipeline,
  type WebGPURenderer,
} from "three/webgpu";
import { letWait } from "../pipelines";
import { switchedOff } from "../stats";

type Picture = Node<"vec4">;

/** The material a pipeline draws its picture with: three keeps it to itself. */
function materialOf(pipeline: RenderPipeline) {
  const quad = "_quadMesh" in pipeline ? pipeline._quadMesh : null;

  return quad instanceof QuadMesh && quad.material instanceof Material
    ? quad.material
    : null;
}

/**
 * The frame's last draw, over the whole canvas. A few things are only now and
 * then in it (water on the lens, a quake going by), and having them in the
 * shader is dear whether or not they're to be seen: 0.2 ms and more of a frame
 * at 2880x1408 on an M1. So there are two of it, the whole picture and a
 * `plain` one without them, drawn while `shows` says there are none.
 */
export function createPresenter(renderer: WebGPURenderer) {
  const make = () => {
    const pipeline = new RenderPipeline(renderer);
    // Tone mapped and dithered by hand, as its last node (see dithered).
    pipeline.outputColorTransform = false;

    return pipeline;
  };

  const whole = make();
  let plain: RenderPipeline | null = null;
  let shows = () => true;
  let asked = false;
  let built = false;

  return {
    /** The whole picture's, for the cost tools to draw with (../cost.ts). */
    whole,

    show(picture: Picture, without?: { plain: Picture; shows: () => boolean }) {
      whole.outputNode = picture;

      if (!without || switchedOff("plainframe")) return;
      plain = make();
      plain.outputNode = without.plain;
      shows = without.shows;
    },

    render() {
      if (!plain || shows()) {
        whole.render();

        return;
      }

      // Until the plain one's compiled the whole one is drawn over it, so
      // that nothing waits for it, and both are ready from then on.
      const material = asked ? null : materialOf(plain);

      const waits =
        asked ||
        (!!material &&
          letWait(renderer, material, () => {
            built = true;
          }));

      asked = true;
      plain.render();

      if (built) return;
      whole.render();
      built = !waits;
    },

    dispose() {
      whole.dispose();
      plain?.dispose();
    },
  };
}
