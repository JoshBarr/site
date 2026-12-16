import { Box3, type Camera, Sphere } from "three/webgpu";
import { coverageQuery, viewFrustum } from "./coverage";

/** One contribution to a cell. A page can feed several contributions and a
 * batch can draw contributions from several pages. Neither identifies it. */
export interface Contribution {
  id: string;
  bounds: Box3 | Sphere;
  batch: string;
  page?: string;
  resident: boolean;
  children?: Contribution[];
}

/** Test clipped bounds so a large page covering several cells cannot make
 * all of them visible. Only the selected contributions earn draws, while
 * missing children still earn requests. */
export function queryCell(cell: Box3, camera: Camera) {
  const view = viewFrustum()(camera);
  const bounds = new Box3();
  const loose = new Set<string>();

  function visible(part: Contribution) {
    const shape = part.bounds;

    if (!shape.intersectsBox(cell)) return false;

    if (shape instanceof Sphere) shape.getBoundingBox(bounds);
    else bounds.copy(shape);

    if (!view.intersectsBox(bounds.intersect(cell))) return false;

    // Keep the tighter wind-expanded patch sphere. Its enclosing box can
    // put an extra row of plants across a sloping frustum plane.
    if (shape instanceof Sphere && !view.intersectsSphere(shape)) {
      loose.add(part.id);

      return false;
    }

    return true;
  }

  const needed = new Set<string>();
  const selected = new Map<string, Contribution>();
  const fallback = new Map<string, string[]>();
  const uncovered = new Set<string>();
  const replaced = new Set<string>();
  const held = new Map<string, string>();

  const visit = coverageQuery<Contribution>({
    visible,
    children: (part) => part.children,
    ready: (part) => part.resident,
    need(part) {
      if (part.page) needed.add(part.page);
    },
    select: (part) => selected.set(part.id, part),
    gap: (part) => uncovered.add(part.id),
    replace: (part) => replaced.add(part.id),
    hold(parent, children) {
      for (const child of children) held.set(child.id, parent.id);

      fallback.set(
        parent.id,
        children.filter((child) => !child.resident).map((child) => child.id)
      );
    },
  });

  return {
    visit,
    needed,
    selected,
    fallback,
    uncovered,
    replaced,
    held,
    loose,
  };
}
