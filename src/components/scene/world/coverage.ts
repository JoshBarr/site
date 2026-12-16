import { type Camera, Frustum, Matrix4 } from "three/webgpu";

/** One reusable frustum per view. The caller owns the final camera pose. */
export function viewFrustum() {
  const clip = new Matrix4();
  const view = new Frustum();

  return (camera: Camera) => {
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);

    return view.setFromProjectionMatrix(
      clip,
      camera.coordinateSystem,
      camera.reversedDepth
    );
  };
}

interface Coverage<T> {
  visible(part: T): boolean;
  children(part: T): readonly T[] | undefined;
  /** Reserve the visible siblings together, or stay at this level. */
  refine?(children: readonly T[]): boolean;
  ready(part: T): boolean;
  /** An empty placeholder can be ready without covering any of its children. */
  canHold?(part: T): boolean;
  need(part: T): void;
  select(part: T): void;
  gap?(part: T): void;
  hold?(parent: T, children: readonly T[]): void;
  replace?(parent: T): void;
}

/**
 * Walk one view independently. Never retire a ready parent into a partial
 * set of children. On a cold cut with no parent, show whatever is ready.
 * The page requests can be shared across views, the replacement decision
 * belongs to this view alone.
 */
export function coverageQuery<T>(view: Coverage<T>) {
  function visit(part: T) {
    const branch = view.children(part);

    if (branch?.length) {
      const children = branch.filter(view.visible);

      // Loose parent bounds can span a gap between children.
      if (!children.length) return;

      if (!view.refine || view.refine(children)) {
        const complete = children.every(view.ready);

        if (complete || !view.ready(part) || view.canHold?.(part) === false) {
          if (complete) view.replace?.(part);
          else view.need(part);

          children.forEach(visit);

          return;
        }

        children.forEach(view.need);
        view.hold?.(part, children);
      }
    }

    view.need(part);

    if (view.ready(part)) view.select(part);
    else view.gap?.(part);
  }

  return (part: T) => {
    if (view.visible(part)) visit(part);
  };
}
