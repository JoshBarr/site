import {
  BARING_HEAD,
  LighthouseSpec,
  lighthouseHeight,
  PENCARROW,
  PENCARROW_LOWER,
  POINT_HALSWELL,
} from "../../../src/components/scene/landmarks/lighthouseGeometry";
import {
  KAUKAU_TOWER,
  LatticeTowerSpec,
  MT_VICTORIA_TOWER,
  towerHeight,
} from "../../../src/components/scene/landmarks/latticeGeometry";

import * as sites from "./sites";
import { turbineSite } from "../../../src/components/scene/landmarks/turbineSite";
import {
  BROOKLYN,
  KAUKAU,
  MILL_CREEK,
  MT_VICTORIA,
  Site,
  WEST_WIND,
} from "./sites";
import { turbineLights } from "../../../src/components/scene/landmarks/turbineLights";
import {
  E_44,
  SWT_2_3_82,
  TurbineModel,
} from "../../../src/components/scene/landmarks/turbineModels";
import {
  nztmToWorld,
  TileIndex,
} from "../../../src/components/scene/terrain/manifest";
import { VERTICAL_SCALE } from "../../../src/components/scene/terrain/scale";
import {
  prepareLights,
  type ObstructionLight,
} from "../../../src/components/scene/landmarks/beacons";
import type { PlacedLighthouse } from "../../../src/components/scene/landmarks/Lighthouses";
import type {
  BucketData,
  FountainData,
  TowerData,
  BeaconData,
  FocusData,
} from "../../../src/components/scene/landmarks/prepared";
import { HEIGHT } from "../../../src/components/scene/bucket/model";
import { SITE, GROUND, POOL, toLocal, YAW } from "./bucket";
import { FOUNTAIN, ROTUNDA, rules } from "./fountain";

type Point = [number, number, number];

/** What autofocus sees of a lattice tower: its taper. */
function towerSubject(spec: LatticeTowerSpec, base: Point): FocusData {
  return {
    kind: "post",
    base,
    height: towerHeight(spec),
    profile: [
      [0, spec.baseWidth / 2],
      ...spec.sections.map(({ top, width }): [number, number] => [
        top,
        width / 2,
      ]),
    ],
  };
}

/** What autofocus sees of a turbine: its tower, and the disc its rotor sweeps. */
function turbineSubjects(model: TurbineModel, [x, y, z]: Point): FocusData[] {
  return [
    {
      kind: "post",
      base: [x, y, z],
      height: model.hubHeight,
      profile: [
        [0, model.towerBaseRadius],
        [model.hubHeight, model.towerTopRadius],
      ],
    },
    {
      kind: "ball",
      centre: [x, y + model.hubHeight, z],
      radius: model.rotorRadius,
    },
  ];
}

/** What autofocus sees of a lighthouse: its tower. */
function lighthouseSubject({ spec, position }: PlacedLighthouse): FocusData {
  return {
    kind: "post",
    base: position,
    height: lighthouseHeight(spec),
    profile: [
      [0, spec.baseRadius],
      [spec.towerHeight, spec.topRadius],
    ],
  };
}

/** Each lighthouse and where it stands. */
const LIGHTHOUSES: [string, LighthouseSpec, Site][] = [
  ["pencarrow", PENCARROW, sites.PENCARROW],
  ["lower", PENCARROW_LOWER, sites.PENCARROW_LOWER],
  ["baring", BARING_HEAD, sites.BARING_HEAD],
  ["halswell", POINT_HALSWELL, sites.POINT_HALSWELL],
];

export function landmarkData(index: TileIndex) {
  // Ground heights are from the DEM; the terrain is drawn exaggerated.
  const place = ([e, n, ground]: Site): Point => {
    const [x, z] = nztmToWorld(index.manifest, e, n);

    return [x, ground * VERTICAL_SCALE, z];
  };

  const westWind = WEST_WIND.map(place);
  const millCreek = MILL_CREEK.map(place);
  const brooklyn = [place(BROOKLYN)];
  const kaukau = place(KAUKAU);
  const mtVictoria = place(MT_VICTORIA);

  const lighthouses: PlacedLighthouse[] = LIGHTHOUSES.map(
    ([id, spec, site]) => ({
      id,
      spec,
      position: place(site),
    })
  );

  const farms: TowerData["farms"] = [
    {
      model: SWT_2_3_82,
      positions: [...westWind, ...millCreek],
      feeds: [
        ...westWind.map(() => "westWind"),
        ...millCreek.map(() => "millCreek"),
      ],
    },
    { model: E_44, positions: brooklyn, feeds: [null] },
  ];

  for (const farm of farms)
    farm.sites = farm.positions.map((_, i) => turbineSite(i));

  const towers = [
    { id: "kaukau", spec: KAUKAU_TOWER, position: kaukau },
    { id: "victoria", spec: MT_VICTORIA_TOWER, position: mtVictoria },
  ];

  const regional: TowerData = {
    farms,
    towers,
    focus: [
      ...farms.flatMap(({ model, positions }) =>
        positions.flatMap((p) => turbineSubjects(model, p))
      ),
      ...towers.map(({ spec, position }) => towerSubject(spec, position)),
    ],
    lights: prepareLights([
      ...turbineLights(SWT_2_3_82, farms[0].positions),
      ...towers.flatMap(({ spec, position: [x, y, z] }) =>
        spec.lights.map((h): ObstructionLight => ({
          position: [x, y + h, z],
        }))
      ),
    ]),
  };

  const beacons: BeaconData = {
    lighthouses,
    focus: lighthouses.map(lighthouseSubject),
  };

  const position = place([...SITE, GROUND]);

  const bucket: BucketData = {
    position,
    yaw: YAW,
    height: HEIGHT,
    edge: POOL.map(([e, n]) => toLocal(e, n)),
  };

  const fountain: FountainData = {
    position: nztmToWorld(index.manifest, ...FOUNTAIN),
    sensor: nztmToWorld(index.manifest, ...ROTUNDA),
    rules,
  };

  return { regional, beacons, bucket, fountain };
}
