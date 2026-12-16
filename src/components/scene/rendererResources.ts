import { Fn } from "three/tsl";
import type { Renderer } from "three/webgpu";

// R3F gives a canvas one renderer. A new graph, a mirror and shader
// compilation all need that same renderer's bindings. Never infer a current
// renderer from the most recent frame or from a module-level default.
interface Lifetime {
  owners: number;
  release: (() => void)[];
}

const lifetimes = new WeakMap<Renderer, Lifetime>();

function lifetime(renderer: Renderer) {
  let entry = lifetimes.get(renderer);

  if (!entry) {
    entry = { owners: 0, release: [] };
    lifetimes.set(renderer, entry);
  }

  return entry;
}

/** Own resources across graph replacements. Strict Mode reattaches in
 * the same turn, while siblings still hold the original node bindings. */
export function retainRenderer(renderer: Renderer) {
  const entry = lifetime(renderer);
  entry.owners++;

  return () => {
    if (--entry.owners) return;
    queueMicrotask(() => {
      if (entry.owners || lifetimes.get(renderer) !== entry) return;
      lifetimes.delete(renderer);

      for (const release of entry.release.reverse()) release();
    });
  };
}

/** Allocate on first use. Release dependent passes before their inputs. */
export function perRenderer<T extends object>(
  create: (renderer: Renderer) => T,
  dispose?: (resource: T) => void
) {
  const resources = new WeakMap<Renderer, T>();

  return (renderer: Renderer) => {
    const found = resources.get(renderer);

    if (found) return found;
    const resource = create(renderer);
    resources.set(renderer, resource);
    lifetime(renderer).release.push(() => {
      resources.delete(renderer);
      dispose?.(resource);
    });

    return resource;
  };
}

/** Shared TSL expressions choose their concrete input when Three builds
 * the shader. No callback or uniform copy is needed at draw time. */
export function rendererNode<T>(read: (renderer: Renderer) => T) {
  return Fn((builder) => read(builder.renderer))();
}
