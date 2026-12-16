import { compileLOD } from "../assets/lod";
import { profiles } from "./carProfiles";
import { vehicles } from "./vehicles";

// A light chassis includes the box truck. Only passenger profiles have
// a shared silhouette beyond their last model-specific mesh.
const light = [
  { id: "Close", kind: "mesh", minPixels: 96 },
  { id: "Medium", kind: "mesh", minPixels: 22, includeMin: true },
] as const;

const cars = compileLOD([
  ...light,
  { id: "Low", kind: "mesh", minPixels: 9, includeMin: true },
  { id: "Far", kind: "mesh" },
]);

const box = compileLOD([...light, { id: "Far", kind: "mesh" }]);

const rigs = compileLOD([
  { id: "Close", kind: "mesh", minPixels: 148 },
  { id: "Medium", kind: "mesh", minPixels: 28, includeMin: true },
  { id: "Far", kind: "mesh" },
]);

export const vehicleDetails = vehicles.map(({ name, tractor }) => {
  const profile = profiles[name];

  return {
    lod: profile ? cars : tractor ? rigs : box,
    tinyRoof: profile ? !!profile.blackRoof : null,
  };
});
