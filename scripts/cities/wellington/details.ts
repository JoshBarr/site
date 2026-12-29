import {
  prepareLights,
  type ObstructionLight,
} from "../../../src/components/scene/landmarks/beacons";
import { recreation } from "./park";
import { reduced, steelLOD } from "../../models/lod";
import { stepper } from "../../models/steps";
import {
  Box3,
  InstancedBufferAttribute,
  MeshBasicMaterial,
  Vector3,
  type BufferGeometry,
  type InstancedMesh,
} from "three/webgpu";
import { detailTiles } from "../../models/tiles";
import type { Point } from "../../../src/components/scene/assets/modelPack";
import type { Section } from "../../../src/components/scene/details/types";
import {
  nztmToWorld,
  type TileIndex,
} from "../../../src/components/scene/terrain/manifest";
import { VERTICAL_SCALE } from "../../../src/components/scene/terrain/scale";
import {
  createWaterfront,
  createCanopy,
  createTePapaDeck,
  createTePapaStairs,
} from "../../../src/components/scene/port/waterfrontGeometry";
import { WATERFRONT_ORIGIN } from "../../../src/components/scene/port/wharfPlan";
import {
  CENTREPORT_CRANE,
  createCraneGeometry,
  craneHeight,
  craneLightPoints,
} from "../../../src/components/scene/port/craneGeometry";
import {
  LUFFING_CRANE_SPEC,
  TRIPOD_CRANE_SPEC,
  createLuffingCraneGeometry,
  createTripodCraneGeometry,
  luffingCraneHeight,
  tripodCraneHeight,
} from "../../../src/components/scene/port/heritageCraneGeometry";
import {
  CRANES,
  WHARF_BEARING,
  YARD,
} from "../../../src/components/scene/port/terminal";
import {
  LUFFING_CRANE,
  TRIPOD_CRANE,
  type Site,
} from "../../../scripts/cities/wellington/sites";
import {
  createEquipmentGeometry,
  LIGHTHOUSE_HEIGHT,
} from "../../../src/components/scene/playground/equipment";
import { createSurfaceGeometry } from "../../../src/components/scene/playground/surface";
import {
  EQUIPMENT,
  groundAt,
} from "../../../src/components/scene/playground/layout";
import { ANCHOR } from "../../../src/components/scene/playground/site";
import { yardGeometry } from "./yard";
import { clearings, modelClearings, parkClearings } from "./clearings";
import { playgroundPaint } from "./playground";
import { publicGlass } from "./civic/glass";
import { CIVIC } from "./civic";
import { MONUMENTS } from "./monuments";
import type { Monument } from "./monuments/types";
import { UMBRELLAS } from "./umbrellas";

function instances(mesh: InstancedMesh, start = 0, end = mesh.count) {
  const geometry = mesh.geometry.clone();

  for (const [name, attr] of [
    ["matrix", mesh.instanceMatrix],
    ["paint", mesh.instanceColor!],
    ["lamp", mesh.geometry.getAttribute("lamp")],
  ] as const) {
    const copy = new InstancedBufferAttribute(
      attr.array.slice(start * attr.itemSize, end * attr.itemSize),
      attr.itemSize
    );

    geometry.setAttribute(name, copy);
  }

  geometry.boundingBox = mesh.boundingBox!.clone();

  return geometry;
}

/** How far off a building's seen that the city's tiles leave out, m a pixel. */
const WHOLE_LIMIT = 40;

/**
 * And what's added to one, or behind its glass: as far as the finest tiles go,
 * which are what has the holes (Buildings.tsx's lodFactor, 2.6 km or so).
 */
const PART_LIMIT = 5;

/** An umbrella's two or three pixels wide by then. */
const UMBRELLA_LIMIT = 1;

/** Parts of buildings put together, so that a square of the city is one draw. */
class Merged {
  private readonly all: {
    at: Point;
    solid: BufferGeometry;
    glass?: BufferGeometry;
  }[] = [];

  add(at: Point, solid: BufferGeometry, glass?: BufferGeometry) {
    this.all.push({ at, solid, glass });
  }

  /** By the square `cell` says each is in, about the first one's place. */
  *squares(cell: (v: number) => number) {
    const groups = Map.groupBy(
      this.all,
      ({ at: [x, , z] }) => cell(x) + "-" + cell(z)
    );

    for (const [key, group] of groups) {
      const [{ at }] = group;

      const shapes = (kind: "solid" | "glass") =>
        group.flatMap((part) => {
          const shape = part[kind];

          return shape?.getAttribute("position").count
            ? [
                shape
                  .clone()
                  .translate(
                    part.at[0] - at[0],
                    part.at[1] - at[1],
                    part.at[2] - at[2]
                  ),
              ]
            : [];
        });

      yield [
        key,
        { at, solid: shapes("solid"), glass: shapes("glass") },
      ] as const;
    }
  }
}

export async function prepareDetails(index: TileIndex) {
  const tiles = detailTiles(index.manifest, 7);
  const { manifest, encode } = tiles;
  const lights: ObstructionLight[] = [];

  const add: typeof tiles.add = (shape, item) => {
    switch (item.finish.type) {
      case "steel":
        tiles.add(shape, { ...item, fineBelow: 1.8 }, steelLOD(shape));
        break;
      default:
        tiles.add(shape, item);
    }
  };

  const place = ([e, n, h]: Site): Point => {
    const [x, z] = nztmToWorld(index.manifest, e, n);

    return [x, h * VERTICAL_SCALE, z];
  };

  const origin = place([...WATERFRONT_ORIGIN, 0]);
  const [x, , z] = origin;
  const material = new MeshBasicMaterial();
  const waterfront = createWaterfront(material, new Vector3(...origin));
  const size = index.tileSize(7);
  const cell = (v: number) => Math.floor((v + manifest.rootSize / 2) / size);
  const parts = new Map<string, typeof waterfront.sections>();

  for (const section of waterfront.sections) {
    const centre = section.bounds.getCenter(new Vector3());
    const key = cell(centre.x) + "-" + cell(centre.z);

    if (!parts.has(key)) parts.set(key, []);
    parts.get(key)!.push(section);
  }

  // Keep the original 64 m visibility sections inside each 512 m tile.
  for (const [key, group] of parts) {
    const bounds = new Box3();
    const sections: Section[] = [];
    const count = group.reduce((sum, s) => sum + s.count, 0);
    const shape = instances(waterfront.mesh, 0, count);
    let offset = 0;

    for (const section of group) {
      const { start, count, bounds: box, levels } = section;

      for (const [name, attr] of [
        ["matrix", waterfront.mesh.instanceMatrix],
        ["paint", waterfront.mesh.instanceColor!],
        ["lamp", waterfront.mesh.geometry.getAttribute("lamp")],
      ] as const) {
        const n = attr.itemSize;
        shape
          .getAttribute(name)
          .array.set(
            attr.array.subarray(start * n, (start + count) * n),
            offset * n
          );
      }

      bounds.union(box);
      sections.push({
        bounds: [box.min.toArray(), box.max.toArray()],
        levels,
        start: offset,
      });
      offset += count;
    }

    shape.boundingBox = bounds.translate(new Vector3(-x, 0, -z));
    add(shape, {
      id: "pier-" + key,
      name: "wharf",
      position: origin,
      limit: 3,
      finish: { type: "boxes", sections },
    });
  }

  manifest.clearings = clearings.map(([e, n, r]) => [x + e, z - n, r]);
  const paint = { type: "paint", roughness: 0.95, doubleSided: true } as const;
  tiles.add(
    createCanopy(),
    {
      id: "canopy",
      name: "canopy",
      position: origin,
      limit: 4,
      fineBelow: 0.85,
      finish: paint,
    },
    createCanopy(true)
  );
  tiles.add(
    createTePapaDeck(),
    {
      id: "deck",
      name: "deck",
      position: origin,
      limit: 3,
      fineBelow: 0.45,
      finish: paint,
    },
    createTePapaDeck(true)
  );
  const stairs = createTePapaStairs(material);
  add(instances(stairs.mesh), {
    id: "stairs",
    name: "tidal stairs",
    position: [x, stairs.mesh.position.y, z],
    limit: 0.65,
    finish: { type: "boxes", tidalDrop: stairs.drop },
  });
  const cargo = yardGeometry(index, YARD, WHARF_BEARING);
  tiles.add(
    cargo.fine,
    {
      id: "yard",
      name: "container yard",
      position: [0, 0, 0],
      limit: 10,
      fineBelow: 0.95,
      farFrom: 3.5,
      finish: { type: "cargo" },
    },
    cargo.base,
    cargo.far
  );

  const radians = (a: number) => (a * Math.PI) / 180;
  const facing = (bearing: number) => Math.PI / 2 - radians(bearing);
  const quay = 175;
  const luff = place(LUFFING_CRANE);
  const tripod = place(TRIPOD_CRANE);
  const l = LUFFING_CRANE_SPEC;
  const t = TRIPOD_CRANE_SPEC;
  add(createLuffingCraneGeometry(l, radians(158 - quay)), {
    id: "luffing",
    name: "luffing crane",
    position: luff,
    yaw: facing(158),
    limit: 14,
    finish: { type: "steel", colour: l.colour },
    post: {
      base: luff,
      height: luffingCraneHeight(l),
      radius: l.portalWidth / 2,
    },
  });
  add(createTripodCraneGeometry(t), {
    id: "tripod",
    name: "tripod crane",
    position: tripod,
    yaw: facing(90),
    limit: 14,
    finish: { type: "steel", colour: t.colour },
    post: {
      base: tripod,
      height: tripodCraneHeight(t),
      radius: t.footRadius / 2,
    },
  });
  const crane = CENTREPORT_CRANE;

  CRANES.forEach((site, i) => {
    const pose =
      i % 2 ? { boom: radians(80), trolley: 0 } : { boom: 0, trolley: 32 };

    const yaw = facing(WHARF_BEARING - 90);
    const position = place(site);
    add(createCraneGeometry(crane, pose), {
      id: "crane-" + i,
      name: "container crane",
      position,
      yaw,
      limit: 32,
      finish: { type: "steel", colour: crane.colour },
      post: {
        base: position,
        height: craneHeight(crane, pose),
        radius: crane.gauge / 2,
      },
    });

    for (const light of craneLightPoints(crane, pose))
      lights.push({
        low: true,
        position: light
          .applyAxisAngle(new Vector3(0, 1, 0), yaw)
          .add(new Vector3(...position))
          .toArray(),
      });
  });

  const park = place([...ANCHOR, 0]);
  const [e, n] = EQUIPMENT.lighthouse;
  const base = place([ANCHOR[0] + e, ANCHOR[1] + n, groundAt(e, n)]);
  tiles.add(
    createEquipmentGeometry(VERTICAL_SCALE),
    {
      id: "equipment",
      name: "playground",
      toggle: "playground",
      position: park,
      limit: 2.25,
      fineBelow: 0.12,
      farFrom: 0.5,
      finish: { type: "tint" },
      post: { base, height: LIGHTHOUSE_HEIGHT, radius: 1.5 },
    },
    createEquipmentGeometry(VERTICAL_SCALE, "base"),
    createEquipmentGeometry(VERTICAL_SCALE, "far")
  );
  const surface = createSurfaceGeometry(VERTICAL_SCALE);
  tiles.add(
    surface,
    {
      id: "rubber",
      name: "playground",
      toggle: "playground",
      position: park,
      limit: 3,
      fineBelow: 0.12,
      farFrom: 0.5,
      finish: { type: "decal", map: "rubber.png" },
    },
    reduced(surface, 0.035),
    reduced(surface, 0.09).translate(0, 0.06, 0)
  );

  const { full, equipment, paving, beds, parking, image } = await recreation(
    index,
    origin
  );

  for (const [e, s, r] of parkClearings)
    manifest.clearings.push([x + e, z + s, r]);
  tiles.add(
    paving,
    {
      id: "garden",
      name: "park paving",
      position: origin,
      limit: 1.6,
      fineBelow: 0.31,
      finish: { type: "paving", map: "garden.png", planting: "wetland" },
    },
    reduced(paving, 0.06).translate(0, 0.04, 0),
    undefined,
    beds
  );
  tiles.add(
    full,
    {
      id: "recreation",
      name: "Waitangi Park recreation",
      position: origin,
      limit: 0.55,
      fineBelow: 0.2,
      finish: { type: "paint", roughness: 0.93, doubleSided: true },
    },
    equipment
  );

  // Public buildings, whole or in part. A whole one is there from any
  // distance, as the tiles have none. So is a monument on a skyline.
  const added = new Merged();

  const step = await stepper("public/scenery/details");

  /** All of these come down with distance. */
  const stepped = (...made: Parameters<typeof step>) => {
    if (!made[0].length) return;
    const { detail, whole, near, far } = step(...made);
    tiles.add(whole, detail, near, far);
  };

  const alone = ({ id, name, site, create }: Monument) => {
    const { solid, glass } = create();
    const position = place([...site]);

    stepped([solid], { id, name, position, limit: WHOLE_LIMIT }, "civic");

    if (glass)
      stepped(
        [glass],
        {
          id: id + "-glass",
          name: name + " glass",
          position,
          limit: WHOLE_LIMIT,
        },
        "glazing"
      );
  };

  const among = ({ site, create }: Monument) => {
    const { solid, glass } = create();
    added.add(place([...site]), solid, glass);
  };

  for (const civic of CIVIC)
    if (civic.instead === "building") alone(civic);
    else among(civic);

  for (const monument of MONUMENTS) {
    if (monument.far) alone(monument);
    else among(monument);

    if (!monument.clear) continue;
    const [x, , z] = place([...monument.site]);
    manifest.clearings.push([x, z, monument.clear]);
  }

  for (const [e, n, r] of modelClearings) {
    const [x, , z] = place([e, n, 0]);
    manifest.clearings.push([x, z, r]);
  }

  // Glass walls elsewhere, which the finest tiles have holes for.
  const own = new Set(
    CIVIC.flatMap(({ osm, instead }) => (instead ? [osm] : []))
  );

  for (const { at, solid, glass } of publicGlass(index.manifest.origin, own))
    added.add(at, solid, glass);

  for (const [key, { at, solid, glass }] of added.squares(cell))
    for (const [shapes, type] of [
      [solid, "civic"],
      [glass, "glazing"],
    ] as const)
      stepped(
        shapes,
        {
          id: type + "-" + key,
          name: "Public buildings",
          position: at,
          limit: PART_LIMIT,
        },
        type
      );

  const umbrellas = new Merged();

  for (const { site, create } of UMBRELLAS)
    umbrellas.add(place([...site]), create().solid);

  for (const [key, { at, solid }] of umbrellas.squares(cell))
    stepped(
      solid,
      {
        id: "umbrellas-" + key,
        name: "Umbrellas",
        position: at,
        limit: UMBRELLA_LIMIT,
      },
      "civic"
    );

  manifest.beacons = prepareLights(lights);
  const files = encode();
  files.set("garden.png", image);
  files.set("parking.bin", parking);
  files.set("rubber.png", await playgroundPaint());

  return files;
}
