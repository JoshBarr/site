import { createHash } from "node:crypto";
import {
  Box3,
  BufferGeometry,
  Float32BufferAttribute,
  Vector3,
} from "three/webgpu";

import {
  nztmToWorld,
  type TileIndex,
} from "../../../src/components/scene/terrain/manifest";
import { VERTICAL_SCALE } from "../../../src/components/scene/terrain/scale";
import { WIRE_STRIDE } from "../../../src/components/scene/power/grid";
import { layOut } from "../../../src/components/scene/power/network";
import { SPECS } from "../../../src/components/scene/power/towers";
import {
  BODY,
  createTowerGeometry,
} from "../../../src/components/scene/power/pylonGeometry";
import { createRibbonGeometry } from "../../../src/components/scene/power/ribbon";
import {
  intoCells,
  type Ball,
} from "../../../src/components/scene/power/cells";
import type {
  Kind,
  PowerRun,
  PowerIndex,
  Reach,
} from "../../../src/components/scene/power/tiles";
import { joinGeometries } from "../../../src/components/scene/multiDraw";
import { encodePack } from "../../models/pack";
import { feeding, HAYWARDS, SUBSTATIONS } from "./feeding";
import { STRUCTURES, SPANS, CABLES } from "./grid";
import { landed } from "./substations";

interface Instance extends Ball {
  height: number;
  gauge: number;
  link: number;
  attributes: Record<string, number[]>;
}

function limits(instances: Instance[], cable: boolean) {
  return {
    height: Math.max(...instances.map((i) => i.height)),
    gauge: Math.max(...instances.map((i) => i.gauge)),
    hasLink: instances.some((i) => i.link !== 0),
    cable,
  };
}

// A crossing belongs to the tile of its midpoint. Include both ends and
// the sag in its bounds so it is visible even from the neighbouring tile.
function chord(a: number[], b: number[], extra: number): Ball {
  const [x, y, z] = a;

  return {
    x: (x + b[0]) / 2,
    y: (y + b[1]) / 2,
    z: (z + b[2]) / 2,
    radius: Math.hypot(x - b[0], y - b[1], z - b[2]) / 2 + extra,
  };
}

export function preparePower(index: TileIndex) {
  const world = (e: number, n: number) => nztmToWorld(index.manifest, e, n);

  const { structures, modelled } = landed(STRUCTURES);

  const { towers, wires, strung } = layOut(
    structures,
    SPANS,
    (e, n, h) => {
      const [x, z] = world(e, n);

      return [x, h * VERTICAL_SCALE, z];
    },
    VERTICAL_SCALE
  );

  const fed = feeding(STRUCTURES, SPANS, SUBSTATIONS);
  const terminal = world(...HAYWARDS);

  const distance = (x: number, z: number, at: number[]) =>
    Math.hypot(x - at[0], z - at[2]);

  const pages = new Map<string, Map<Kind, Instance[]>>();
  const counts = new Map<Kind, number>();
  const files = new Map<string, Buffer>();
  const level = 3;

  const cell = (v: number) =>
    Math.floor((v + index.manifest.rootSize / 2) / index.tileSize(level));

  function add(kind: Kind, item: Instance) {
    const key = [level, cell(item.x), cell(item.z)].join("/");

    if (!pages.has(key)) pages.set(key, new Map());
    const groups = pages.get(key)!;

    if (!groups.has(kind)) groups.set(kind, []);
    groups.get(kind)!.push(item);
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }

  let nearest = Infinity;
  let start = towers[0];
  towers.forEach((tower, id) => {
    const { kind, height, position, yaw } = tower;
    const [x, y, z] = position;

    // The speed of the switch-on animation must not depend on residency.
    const spread = Math.max(
      ...towers.map((other) => distance(x, z, other.position))
    );

    const away = distance(...terminal, position);

    if (away < nearest) {
      nearest = away;
      start = { ...tower, spread };
    }

    if (modelled.has(id)) return;

    add(kind, {
      x,
      y: y + height / 2,
      z,
      radius: height,
      height,
      gauge: 0,
      link: fed.link[id],
      attributes: {
        place: [...position, yaw],
        stands: [(height - SPECS[kind].head) / BODY, 1, fed.link[id]],
        source: [id],
        pick: [height, spread],
      },
    });
  });
  strung.forEach((span, i) => {
    const [a, b] = SPANS[span];
    const at = i * WIRE_STRIDE;
    const start = Array.from(wires.subarray(at, at + 3));
    const end = Array.from(wires.subarray(at + 3, at + 6));

    const sag = wires[at + 6],
      gauge = wires[at + 7];

    const link = fed.link[a] & fed.link[b];
    add("wires", {
      ...chord(start, end, sag),
      height: 0,
      gauge,
      link,
      attributes: {
        start,
        end,
        hang: [sag, gauge],
        carries: [1, 1, link],
        source: [a, b],
      },
    });
  });

  for (const cable of CABLES) {
    const points = cable.map(([e, n, floor]) => {
      const [x, z] = world(e, n);

      return [x, 0, z, floor];
    });

    for (let i = 1; i < points.length; i++) {
      const start = points[i - 1],
        end = points[i];

      add("cables", {
        ...chord(
          start,
          end,
          Math.max(Math.abs(start[3]), Math.abs(end[3])) * VERTICAL_SCALE + 10
        ),
        height: 0,
        gauge: 0,
        link: 1,
        attributes: { start, end },
      });
    }
  }

  const catalog: PowerIndex = {
    pages: [],
    templates: [],
    cableName: "Cook Strait cables",
    terminal,
    start,
    cells: 0,
    stations: SUBSTATIONS.map((s) => s.code),
  };

  const templates: Record<string, BufferGeometry> = {};
  const steel: BufferGeometry[] = [];
  let offset = 0;

  for (const [kind, capacity] of counts) {
    if (kind === "cables" || kind === "wires") {
      const ribbon = createRibbonGeometry(kind === "cables" ? 1 : 12);
      templates[kind] = ribbon;
      catalog.templates.push({
        kind,
        capacity,
        first: 0,
        count: ribbon.index!.count,
      });
    } else {
      const shape = createTowerGeometry(SPECS[kind]);
      const count = shape.index!.count;
      catalog.templates.push({ kind, capacity, first: offset, count });
      steel.push(shape);
      offset += count;
    }
  }

  templates.towers = joinGeometries(steel);

  // One row per original tower, shared even by wires stored in other pages.
  const weights = new BufferGeometry();
  weights.boundingBox = new Box3(new Vector3(), new Vector3());
  weights.setAttribute("shares", new Float32BufferAttribute(fed.shares, 1));
  templates.weights = weights;

  for (const [key, groups] of pages) {
    const runs: PowerRun[] = [];
    const shapes: Record<string, BufferGeometry> = {};
    const bounds = new Box3();
    const all: Instance[] = [];

    for (const [kind, items] of groups) {
      const { order, cells } = intoCells(items);
      const shape = new BufferGeometry();
      const box = new Box3();

      for (const { x, y, z, radius } of items) {
        box.expandByPoint(new Vector3(x - radius, y - radius, z - radius));
        box.expandByPoint(new Vector3(x + radius, y + radius, z + radius));
      }

      bounds.union(box);
      all.push(...items);
      shape.boundingBox = box;

      for (const [name, values] of Object.entries(items[0].attributes)) {
        shape.setAttribute(
          name,
          new Float32BufferAttribute(
            order.flatMap((i) => items[i].attributes[name]),
            values.length
          )
        );
      }

      shapes[kind] = shape;
      runs.push({
        kind,
        cells: cells.map(({ centre, radius, first, count }) => ({
          first,
          count,
          centre: centre.toArray(),
          radius,
          ...limits(
            order.slice(first, first + count).map((i) => items[i]),
            kind === "cables"
          ),
        })),
      });
      catalog.cells += cells.length;
    }

    const centre = bounds.getCenter(new Vector3());

    const reach: Reach = {
      centre: centre.toArray(),
      radius: centre.distanceTo(bounds.max),
      ...limits(all, groups.has("cables")),
    };

    const bytes = encodePack(shapes, runs);

    const revision = createHash("sha256")
      .update(bytes)
      .digest("hex")
      .slice(0, 12);

    catalog.pages.push({ key, revision, ...reach });
    files.set(key + ".bin", bytes);
  }

  files.set("index.bin", encodePack(templates, catalog));

  return files;
}
