import {
  BufferGeometry,
  InstancedBufferGeometry,
  InstancedBufferAttribute,
  Mesh,
  Vector3,
  type Renderer,
} from "three/webgpu";
import type { Models } from "../assets/modelPack";
import { canMultiDraw, InstanceRuns } from "../multiDraw";
import { castsNearShadow } from "../landmarks/nearShadow";
import { precompileHidden } from "../pipelines";
import { switchedOff } from "../stats";
import { cellSeen } from "./cells";
import { gridGlowing } from "./energise";
import { towerReach, wireReach } from "./lod";
import { createTowerMaterial } from "./pylonGeometry";
import { createWireMaterial } from "./Wires";
import { createCableMaterial } from "./Cables";
import type { Kind, PowerIndex, PowerRun, Reach } from "./tiles";
import type { PlacedTower } from "./network";

type Bound = Omit<Reach, "centre"> & { centre: Vector3 };

export const bound = (item: Reach): Bound => ({
  ...item,
  centre: new Vector3(...item.centre),
});

// Include the long shadows of towers just outside the view. Allow the
// same lens margin as the railway ribbons and keep distant pulses visible.
export function visible(
  item: Bound,
  eye: Vector3,
  focal: number,
  wireFocal: number,
  sun: number,
  margin = 0
) {
  const lit = gridGlowing(item.hasLink, sun);

  const reach = item.cable
    ? Infinity
    : Math.max(
        item.height ? towerReach(item.height, focal, lit) : 0,
        item.gauge ? wireReach(item.gauge, wireFocal, false, lit) : 0
      );

  return cellSeen(item, (item.height ? 400 : 50) + margin, eye, reach + margin);
}

export function readPage(page: Models<PowerRun[]>) {
  const towers: PlacedTower[] = [];

  const runs = page.metadata.map(({ kind, cells }) => {
    const shape = page.geometry(kind);

    if (kind !== "wires" && kind !== "cables") {
      const at = shape.getAttribute("place");
      const pick = shape.getAttribute("pick");

      for (let i = 0; i < at.count; i++)
        towers.push({
          kind,
          position: [at.getX(i), at.getY(i), at.getZ(i)],
          yaw: at.getW(i),
          height: pick.getX(i),
          spread: pick.getY(i),
        });
    }

    return {
      kind,
      shape,
      cells: cells.map((cell) => ({ ...cell, ...bound(cell) })),
    };
  });

  return { towers, runs };
}

type Run = ReturnType<typeof readPage>["runs"][number];

type Template = PowerIndex["templates"][number];

type Family = "towers" | "wires" | "cables";

function family(kind: Kind): Family {
  return kind === "wires" || kind === "cables" ? kind : "towers";
}

const fields = {
  towers: { place: 4, stands: 3 },
  wires: { start: 3, end: 3, hang: 2, carries: 3 },
  cables: { start: 4, end: 4 },
};

// Keep one indirect mesh per family as pages enter and leave. Without
// indirect draws each pylon design uses its own range in the same template.
export function createPowerPool(
  models: Models<PowerIndex>,
  renderer: Renderer
) {
  const multi = canMultiDraw(renderer);

  const materials = {
    towers: createTowerMaterial(renderer.samples > 1),
    wires: createWireMaterial(false),
    cables: createCableMaterial(),
  };

  function batch(type: Family, templates: Template[], indirect: boolean) {
    const source = models.geometry(type);

    const geometry = indirect
      ? new InstancedBufferGeometry()
      : new BufferGeometry();

    geometry.setIndex(source.index);

    for (const [name, attr] of Object.entries(source.attributes))
      geometry.setAttribute(name, attr);
    const capacity = templates.reduce((n, t) => n + t.capacity, 0);

    const attributes = Object.entries(fields[type]).map(([name, size]) => {
      const attr = new InstancedBufferAttribute(
        new Float32Array(size * capacity),
        size
      );

      geometry.setAttribute(name, attr);

      return { name, attr };
    });

    const mesh = new Mesh(geometry, materials[type]);
    mesh.name =
      type === "towers"
        ? indirect
          ? "towers"
          : templates[0].kind + " towers"
        : type === "wires"
          ? "power lines"
          : models.metadata.cableName;
    mesh.frustumCulled = false;
    mesh.visible = false;

    if (type === "towers") castsNearShadow(mesh);

    if (type === "wires") mesh.renderOrder = 2;

    if (type === "cables") mesh.receiveShadow = true;

    const list = indirect ? new InstanceRuns(models.metadata.cells) : null;

    if (list) {
      list.attach(geometry);
      precompileHidden(mesh);
    } else {
      geometry.setDrawRange(templates[0].first, templates[0].count);
    }

    // With indirect draws every resident cell has a fixed offset until a
    // page arrives or leaves. WebGL needs a contiguous visible prefix.
    const draws: {
      run: Run;
      cell: Run["cells"][number];
      template: Template;
      first: number;
      shown: boolean;
    }[] = [];

    let current: Float32Array | undefined;
    let changed = false;

    const cull =
      type === "cables" ||
      !switchedOff(type === "wires" ? "wirecull" : "towercull");

    function load(runs: Run[]) {
      draws.length = 0;

      for (const template of templates) {
        for (const run of runs) {
          if (run.kind !== template.kind) continue;

          for (const cell of run.cells)
            draws.push({ run, cell, template, first: -1, shown: false });
        }
      }

      changed = true;
    }

    function upload() {
      let first = 0;

      for (const draw of draws) {
        const { run, cell } = draw;

        if (!list && !draw.shown) {
          draw.first = -1;
          continue;
        }

        draw.first = first;

        for (const { name, attr } of attributes) {
          const { array, itemSize } = run.shape.getAttribute(name);
          const begin = cell.first * itemSize;
          attr.array.set(
            array.subarray(begin, begin + cell.count * itemSize),
            first * itemSize
          );
        }

        first += cell.count;
      }

      for (const { attr } of attributes) attr.needsUpdate = true;

      if (!list) {
        mesh.count = first;
        mesh.visible = first > 0;
      }

      changed = false;

      if (current) update(current);
    }

    // Only these channels change when a new grid observation arrives.
    function update(levels: Float32Array) {
      current = levels;

      if (changed || type === "cables") return;

      const attr = geometry.getAttribute(
        type === "towers" ? "stands" : "carries"
      );

      for (const { first, run, cell } of draws) {
        if (first < 0) continue;
        const ids = run.shape.getAttribute("source");

        for (let i = 0; i < cell.count; i++) {
          const at = i + cell.first;
          const a = levels[ids.getX(at)];

          if (type === "towers") attr.setY(first + i, a);
          else attr.setXY(first + i, a, levels[ids.getY(at)]);
        }
      }

      attr.needsUpdate = true;
    }

    function draw(eye: Vector3, focal: number, wireFocal: number, sun: number) {
      if (list && changed) upload();
      list?.begin();

      for (const entry of draws) {
        const { cell, template, first } = entry;
        const show = !cull || visible(cell, eye, focal, wireFocal, sun);

        if (list) {
          if (show)
            list.append(template.first, template.count, first, cell.count);
        } else if (show !== entry.shown) {
          entry.shown = show;
          changed = true;
        }
      }

      if (list) mesh.visible = list.end() > 0;
      else if (changed) upload();
    }

    return { mesh, load, update, draw };
  }

  const batches: ReturnType<typeof batch>[] = [];

  for (const type of ["towers", "wires", "cables"] as const) {
    const templates = models.metadata.templates.filter(
      (t) => family(t.kind) === type
    );

    if (!templates.length) continue;

    const pooled =
      multi &&
      (type === "cables" ||
        !switchedOff(type === "wires" ? "wirecull" : "towercull"));

    if (pooled) batches.push(batch(type, templates, true));
    else
      for (const template of templates)
        batches.push(batch(type, [template], false));
  }

  return {
    batches,
    dispose() {
      for (const { mesh } of batches) mesh.geometry.dispose();

      for (const material of Object.values(materials)) material.dispose();
    },
  };
}
