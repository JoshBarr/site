import type { BufferGeometry } from "three/webgpu";
import type { Point } from "../../../../src/components/scene/assets/modelPack";
import { WATERFRONT_ORIGIN } from "../../../../src/components/scene/port/wharfPlan";
import type { Detail } from "../../../../src/components/scene/details/types";
import type { Structure } from "../../../../src/components/scene/power/grid";
import { VERTICAL_SCALE } from "../../../../src/components/scene/terrain/scale";
import { centralPark } from "./centralPark";
import { gracefield } from "./gracefield";
import { haywards } from "./haywards";
import { kaiwharawhara } from "./kaiwharawhara";
import { type Lod, Yard } from "./kit";
import { melling } from "./melling";
import { oteranga } from "./oteranga";
import { pauatahanui } from "./pauatahanui";
import { takapu } from "./takapu";
import type { Platform } from "./types";
import { westWind } from "./westWind";
import { wilton } from "./wilton";
import { korokoro, petone, porirua, tawa, wainuiomata } from "./zones";

/** How many metres a pixel each plainer version's for, and none at all. */
const PLAINER = 0.11;
const OUTLINE = 0.34;
const LIMIT = 1.4;

/** Over the terrain, whose squares aren't as flat as the yard is, m. */
const LIFT = 0.25;

export const SUBSTATIONS: {
  id: string;
  name: string;
  platforms: Platform[];
}[] = [
  { id: "haywards", name: "Haywards substation", platforms: haywards },
  { id: "wilton", name: "Wilton substation", platforms: wilton },
  { id: "takapu", name: "Takapu Road substation", platforms: takapu },
  { id: "melling", name: "Melling substation", platforms: melling },
  { id: "gracefield", name: "Gracefield substation", platforms: gracefield },
  { id: "pauatahanui", name: "Pāuatahanui substation", platforms: pauatahanui },
  { id: "west-wind", name: "West Wind substation", platforms: westWind },
  {
    id: "central-park",
    name: "Central Park substation",
    platforms: centralPark,
  },
  {
    id: "kaiwharawhara",
    name: "Kaiwharawhara substation",
    platforms: kaiwharawhara,
  },
  { id: "oteranga", name: "Ōteranga Bay cable station", platforms: oteranga },
  {
    id: "wainuiomata",
    name: "Wainuiomata substation",
    platforms: wainuiomata,
  },
  { id: "porirua", name: "Porirua substation", platforms: porirua },
  { id: "tawa", name: "Tawa substation", platforms: tawa },
  { id: "petone", name: "Petone substation", platforms: petone },
  { id: "korokoro", name: "Korokoro substation", platforms: korokoro },
];

const LODS: Lod[] = [0, 1, 2];

type Drawn = [
  all: BufferGeometry,
  item: Detail,
  plainer: BufferGeometry,
  outline: BufferGeometry,
];

/** Every substation's platforms, each as its steel and the rest of it. */
export const substationDetails = ([x0, , z0]: Point): Drawn[] =>
  SUBSTATIONS.flatMap(({ id: site, name, platforms }) =>
    platforms.flatMap(
      ({ id, at: [e, n], turn, level, fall = 0, build }): Drawn[] => {
        const [all, plainer, outline] = LODS.map((lod) => {
          const yard = new Yard(lod, fall * VERTICAL_SCALE);
          build(yard);

          return { steel: yard.steel.build(), solid: yard.solid.build() };
        });

        const item: Omit<Detail, "id" | "finish"> = {
          name,
          position: [x0 + e, level * VERTICAL_SCALE + LIFT, z0 - n],
          yaw: (turn * Math.PI) / 180,
          limit: LIMIT,
          fineBelow: PLAINER,
          farFrom: OUTLINE,
          toggle: "substations",
        };

        return [
          [
            all.solid,
            {
              ...item,
              id: `${site}-${id}`,
              finish: { type: "paint", roughness: 0.8, doubleSided: true },
            },
            plainer.solid,
            outline.solid,
          ],
          [
            all.steel,
            {
              ...item,
              id: `${site}-${id}-steel`,
              finish: { type: "steel", colour: "#9c9c9c" },
            },
            plainer.steel,
            outline.steel,
          ],
        ];
      }
    )
  );

/** How near a modelled gantry a line ends on it, m. */
const ON = 9;

const ENDS = SUBSTATIONS.flatMap(({ platforms }) =>
  platforms.flatMap(({ at: [e, n], turn, ends = [] }) => {
    const angle = (turn * Math.PI) / 180;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];

    return ends.map(([u, v, high]): [number, number, number] => [
      WATERFRONT_ORIGIN[0] + e + u * c - v * s,
      WATERFRONT_ORIGIN[1] + n + u * s + v * c,
      high,
    ]);
  })
);

/**
 * The grid's structures with each gantry that's modelled here as high as it is,
 * rather than as its line's voltage has it, and which ones those are.
 */
export function landed(structures: readonly Structure[]) {
  const modelled = new Set<number>();

  const all = structures.map((own, id): Structure => {
    const [easting, northing, ground, , type, kv] = own;

    if (type !== "X") return own;

    const end = ENDS.find(
      ([e, n]) => Math.hypot(e - easting, n - northing) < ON
    );

    if (!end) return own;
    modelled.add(id);

    return [easting, northing, ground, end[2], type, kv];
  });

  return { structures: all, modelled };
}
