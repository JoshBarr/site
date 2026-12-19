import { compileLOD } from "../assets/lod";
import { profiles } from "./carProfiles";
import { vehicles } from "./vehicles";

// A light chassis includes the box truck. Only passenger profiles have
// a shared silhouette beyond their last model-specific mesh.
const light = [
  { id: "Close", kind: "mesh", minPixels: 96 },
  { id: "Medium", kind: "mesh", minPixels: 22, includeMin: true },
] as const;

function passengerLOD(mediumPixels: number) {
  return compileLOD([
    light[0],
    { ...light[1], minPixels: mediumPixels },
    { id: "Low", kind: "mesh", minPixels: 9, includeMin: true },
    { id: "Far", kind: "mesh" },
  ]);
}

const cars = passengerLOD(light[1].minPixels);

// Rows of stationary cars can put hundreds of medium bodies in view.
// Keep the close detail and distant silhouette cuts and halve the
// distance at which the medium body takes over from the 26 triangles.
export const parkedLOD = passengerLOD(44);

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
