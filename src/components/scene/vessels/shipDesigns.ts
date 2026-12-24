import { FRAME_SIZES } from "./shipBake";
import { fleet, harbourShip } from "../../../city/maritime";
import { CONTAINER_LINES, type Kind, type ShipSpec } from "./models";

// The regulars get their own atlas. Visiting ships share representative
// silhouettes, scaled at draw time to their reported dimensions.
function design(id: string, ship: Omit<ShipSpec, "mmsi" | "antenna">) {
  // Cards yield to the mesh above 50 CSS pixels. The larger frame
  // still covers the transition at double pixel density.
  const frames = FRAME_SIZES;

  return { ...ship, id, mmsi: 512000001, antenna: null, frames };
}

function visitor(
  kind: Kind,
  length: number,
  beam: number,
  id: string = kind,
  name: string | null = null
) {
  const freeboard =
    length >= 80 ? Math.min(14, length * 0.065) : Math.max(0.8, length * 0.09);

  return design(id, { name, kind, length, beam, freeboard });
}

const regulars = new Map(
  fleet.map((ship) => [
    ship,
    design(
      ship.name
        .normalize("NFD")
        .toLowerCase()
        .replace(/[^a-z]/g, ""),
      ship
    ),
  ])
);

const visiting = {
  cruise: visitor("passenger", 196, 29, "cruise"),
  passenger: visitor("passenger", 30, 9),
  cargo: visitor("cargo", 160, 27),
  containers: visitor("cargo", 220, 32, "containers", "MSC"),
  tanker: visitor("tanker", 140, 22),
  tug: visitor("tug", 28, 11),
  pilot: visitor("pilot", 16, 5),
  sailing: visitor("sailing", 11, 3.6),
  pleasure: visitor("pleasure", 10, 3.4),
  fishing: visitor("fishing", 20, 6),
  other: visitor("other", 15, 5),
};

export const designs = [...regulars.values(), ...Object.values(visiting)];

export function designForCard({ name, kind, length }: ShipSpec) {
  const ship = harbourShip(name);

  if (ship) return regulars.get(ship)!;

  if (kind === "passenger" && length >= 45)
    return length >= 80 ? visiting.cruise : visiting.pleasure;

  if ((kind === "cargo" || kind === "tanker") && length < 50)
    return visiting.other;

  if (kind === "cargo" && CONTAINER_LINES.test(name?.toUpperCase() ?? ""))
    return visiting.containers;

  return visiting[kind];
}
