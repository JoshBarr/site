// What a render pipeline's nodes drew into, to free with it. three's
// RenderPipeline.dispose() frees its own quad's material and nothing of the
// nodes in its output: a pass, a render-to-texture node or a blur each keep
// a render target of their own until they're disposed themselves. The
// frame graph is rebuilt when night falls, when rain starts or stops
// and once the clouds' noise is in, and every one before it kept its
// targets: three whole sets after a load, the scene's pass alone 140 MB of
// each at 2130x1230 with four samples, and another at every dusk, dawn and
// shower (2026-12-03).

type Owned = { dispose(): void };

/** Hands back what it's given, having listed it to be freed. */
export type Keep = <T extends Owned | null>(made: T) => T;

/** A list of what's made for one pipeline: `keep` each, `dispose` with it. */
export function ownedTargets() {
  const made: Owned[] = [];

  const keep: Keep = (node) => {
    if (node) made.push(node);

    return node;
  };

  return {
    keep,
    dispose() {
      for (const node of made.splice(0)) node.dispose();
    },
  };
}
