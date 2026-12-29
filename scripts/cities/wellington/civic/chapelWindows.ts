import type { Vec } from "../../../../src/components/scene/models/builder";
import { light, oblong } from "./chapelParts";
import { type Elevation, head, type Opening } from "./elevation";
import type { PaneBuilder } from "./shapes";

// Windows that the plainer suburban churches share.

/**
 * One pane right up into a pointed or a round head. The glass stops where the
 * head begins, as panes' frames are drawn down their sides: over that it's only
 * the dark behind them, which no one can tell at this size.
 */
export function single(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    v = 0.07,
    glow = 0x80,
    rise = 0,
  }: { v?: number; glow?: number; rise?: number } = {}
) {
  const [sill, top] = hole.y;
  const spring = top - (hole.rise ?? 0);

  light(e, glass, oblong(hole.u, [sill, spring]), { v, glow, rise, across: 1 });

  if (!hole.rise) return;
  e.b.use(0x4a4a4a, glow * 0x010101);
  e.face(
    head(hole).map(([u, y]): Vec => [u, y, v - 0.01]),
    [0, 0, 1]
  );
}
