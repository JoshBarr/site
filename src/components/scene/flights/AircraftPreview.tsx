import { useMemo, useEffect } from "react";
import {
  MeshStandardMaterial,
  type BufferGeometry,
  type UniformNode,
} from "three/webgpu";
import { createAircraft } from "./aircraftModels";
import { aircraftMaterial, PAINT_URL } from "./aircraftMaterial";
import {
  aircraftLevel,
  aircraftThresholds,
  designIds,
  trainerFamily,
  isVisitor,
  sharedTypes,
  fleet,
  registrations,
  type DesignId,
} from "./fleet";
import { examples } from "./visitorDrawings";
import { visitors, exemplars } from "./visitors";
import { createRotorGeometry, type Rotor } from "./geometry";
import type { Detail, PreviewModel, Report } from "../models/preview";
import { previewPaint } from "../models/previewPaint";

const usePaint = previewPaint(PAINT_URL);

function Body({
  lit,
  geometry,
  wire,
  neutral,
  level,
  triangles,
  report,
}: {
  lit?: UniformNode<"float">;
  geometry: BufferGeometry;
  wire: boolean;
  neutral: boolean;
  level: Detail;
  triangles: number;
  report: Report;
}) {
  const map = usePaint(level, triangles, report);

  const material = useMemo(
    () =>
      map
        ? aircraftMaterial(map, lit, neutral ? "neutral" : "reference")
        : new MeshStandardMaterial({ vertexColors: true }),
    [map, neutral, lit]
  );

  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh geometry={geometry}>
      <primitive object={material} attach="material" wireframe={wire} />
    </mesh>
  );
}

function preview(id: DesignId, neutral = false): PreviewModel {
  const design = fleet[id];
  const { name, length, span, reference, rotors, retracts } = design;
  const helicopter = rotors[0]?.axis === "y";

  const aliases = Array.from(sharedTypes).flatMap(([type, [design]]) =>
    id === design && (id !== "a320" || neutral) ? [type] : []
  );

  return {
    drawing: isVisitor(id)
      ? {
          url: examples[visitors[id].family].drawing,
          name: visitors[exemplars[visitors[id].family]].name,
        }
      : undefined,
    code: id,
    name: neutral ? name + " · Unbranded" : name,
    sharedWith:
      id === "a320" && neutral
        ? "A318, A319, A220 and 737 variants"
        : aliases.join(", "),
    search: [
      id,
      ...aliases,
      ...(registrations[id] ?? []),
      ...({
        a320: neutral
          ? [
              "737",
              "737 MAX",
              "737-400",
              "737-800",
              "Airbus A220",
              "A220-100",
              "A220-300",
            ]
          : ["Air New Zealand", "A20N"],
        a321: ["Air New Zealand", "A21N"],
        cessna: [
          "Cessna 150",
          "Cessna 152",
          "ZK-LRF",
          "ZK-NJL",
          "ZK-NSE",
          "ZK-TAC",
          "ZK-WUK",
        ],
        C182: ["Cessna 206", "Stationair"],
        C185: ["Cessna 180", "ZK-SKD"],
        skyhawk: ["C172"],
        tomahawk: ["PA38"],
        rescue: ["Life Flight", "CFL06", "ZK-IXS", "ZK-IXM", "EC45"],
        dash: ["DH8C"],
        atr: ["AT76", "AT75"],
        kingAir: ["BE20"],
        caravan: ["C208"],
        j320: ["A320"],
        j321: ["A21N"],
      }[id] ?? []),
    ].join(" "),
    length,
    width: span,
    reference,
    centre: helicopter ? 0.031 : 0.05,
    // Centre the whole rotor sweep in plan view.
    planCentre: helicopter
      ? (rotors[0].hubs[0][2] - rotors[0].radius + 0.5) / 2
      : 0,
    scale: helicopter
      ? 0.65
      : Math.min(0.79, ((isVisitor(id) ? 0.98 : 1.05) * length) / span),
    thresholds: aircraftThresholds,
    select: aircraftLevel,
    retracts,
    airborne: true,
    registrations: registrations[id],
    build(level, gear, code, lit) {
      const body = createAircraft(id, level, gear, code);

      const moving = rotors
        .filter((r) => level !== "Far" || r.far)
        .map((rotor: Rotor) => ({
          rotor,
          geometry: createRotorGeometry(rotor, level !== "Far"),
        }));

      const blade = new MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.47,
      });

      const triangles =
        (body.attributes.position.count +
          moving.reduce(
            (n, { geometry, rotor }) =>
              n + geometry.attributes.position.count * rotor.hubs.length,
            0
          )) /
        3;

      return {
        triangles,
        dispose() {
          body.dispose();

          for (const m of moving) m.geometry.dispose();
          blade.dispose();
        },
        draw(wire, _pixels, _rolling, report) {
          return (
            <group scale={length}>
              <Body
                lit={lit}
                geometry={body}
                wire={wire}
                neutral={neutral}
                level={level}
                triangles={triangles}
                report={report}
              />
              {moving.map(({ rotor, geometry }) =>
                rotor.hubs.map((hub, i) => (
                  <mesh
                    key={rotor.axis + i}
                    position={hub}
                    rotation={[
                      rotor.axis === "y" ? -Math.PI / 2 : 0,
                      rotor.axis === "x" ? Math.PI / 2 : 0,
                      0,
                    ]}
                    geometry={geometry}
                  >
                    <primitive
                      object={blade}
                      attach="material"
                      wireframe={wire}
                    />
                  </mesh>
                ))
              )}
            </group>
          );
        },
      };
    },
  };
}

// Keep one browser entry per family. Selecting a configuration also
// changes its dimensions, gear control and reference photo.
function group(name: string, variants: PreviewModel[]): PreviewModel {
  return {
    ...variants[0],
    name,
    variants,

    search: variants.map((v) => v.name + " " + v.search).join(" "),
  };
}

export const aircraftPreviews = designIds.flatMap((id): PreviewModel[] => {
  if (isVisitor(id)) {
    const { family } = visitors[id];

    if (exemplars[family] !== id) return [];
    const variants = [preview(id)];

    for (const key of designIds) {
      if (key !== id && isVisitor(key) && visitors[key].family === family)
        variants.push(preview(key));
    }

    if (variants.length === 1) return variants;

    return [group(examples[family].name + " · " + id, variants)];
  }

  if (id === "skyhawk" || id === "cherokee") {
    const family = id === "skyhawk" ? "cessna" : "cherokee";

    const variants = designIds.flatMap((key) =>
      trainerFamily(key) === family ? [preview(key)] : []
    );

    if (id === "skyhawk") variants.push(preview(id));

    return [
      group(
        id === "skyhawk"
          ? "Cessna · Skyhawk family"
          : "Piper · Cherokee family",
        variants
      ),
    ];
  }

  if (trainerFamily(id)) return [];

  if (id === "a320" || id === "a321") {
    const airNZ = preview(id);

    return [
      group(airNZ.name, [
        { ...airNZ, name: airNZ.name + " · Air New Zealand" },
        preview(id, true),
      ]),
    ];
  }

  return [preview(id)];
});
