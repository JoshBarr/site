import cuts from "../../../public/roads/wellington/cuts.json";

// Dev-only sparse asset overlay. Load the list before the scene opens so
// terrain, vegetation, traffic and street furniture see the same revision.
export const streetPilot =
  process.env.NODE_ENV === "development" &&
  typeof location !== "undefined" &&
  new URLSearchParams(location.search).has("streetpilot");

const local =
  !process.env.NEXT_PUBLIC_TERRAIN_URL &&
  !process.env.NEXT_PUBLIC_ROADS_URL &&
  !process.env.NEXT_PUBLIC_TREES_URL;

export const wellington =
  local &&
  !streetPilot &&
  typeof location !== "undefined" &&
  !new URLSearchParams(location.search).has("oldstreets");

const patched = new Set(cuts);

export function roadTerrain(level: number, x: number, y: number) {
  return wellington && patched.has(level + "_" + x + "_" + y);
}

let files: Set<string> | undefined;

export async function prepareStreetPilot() {
  const response = await fetch("/street-pilot/files.json");

  if (!response.ok) throw Error("Bake scripts/traffic/pilot/bake.py first");
  files = new Set(await response.json());
}

export function pilotAsset(url: string) {
  if (wellington) {
    if (url === "/trees/manifest.json") return "/roads/wellington/trees.json";

    if (url === "/roads/streets/manifest.json")
      return "/roads/wellington/manifest.json";

    if (url === "/roads/parking.bin" || url === "/roads/lamps.bin")
      return url.replace("/roads/", "/roads/wellington/");
  }

  return files && files.has(url.slice(1)) ? "/street-pilot" + url : url;
}
