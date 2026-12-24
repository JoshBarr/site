import type { DesignId } from "../../components/scene/flights/fleet";
import type { Aircraft } from "../../lib/flights";

// Only the section under the registration changes. Bake three copies in
// the space above the cabin, keeping one pair of atlas panels per design.
export const registrations: Partial<Record<DesignId, string[]>> = {
  kingAir: ["ZK-LFA", "ZK-LFI", "ZK-LFL"],
  C208: ["ZK-PDM", "ZK-SAN"],
  caravan: ["ZK-SAA", "ZK-SAW", "ZK-SAY"],
};

export function registrationIndex(id: DesignId, registration: string | null) {
  const code = registration?.replace("-", "").toUpperCase();

  return registrations[id]?.findIndex((r) => r.replace("-", "") === code) ?? -1;
}

type Identity = Pick<Aircraft, "registration"> &
  Partial<Pick<Aircraft, "callsign" | "hex">>;

// Some Wellington reports carry only a callsign or Mode S address.
// Use the observed address when the registration drops out. Do not map
// shared or anonymous addresses such as 000001 to a particular aircraft.
const addresses = new Map(
  Object.entries({
    c80de3: "ZKWAC",
    c80a8a: "ZKSEA",
    c80429: "ZKEKE",
    c82322: "ZKIXS",
    c83353: "ZKIXM",
    c8057b: "ZKIXC",
    c83356: "ZKIXV",
    c832b1: "ZKIGC",
    c82b04: "ZKIMZ",
    c83729: "ZKLRF",
    c83a2f: "ZKNSE",
    c82b24: "ZKMOB",
    c82a12: "ZKRMT",
    c83e9f: "ZKRFB",
    c83ab5: "ZKNYV",
    c83aae: "ZKNYO",
    c82b23: "ZKTCC",
    c82994: "ZKLCM",
    c84872: "ZKWLF",
    c80018: "ZKHUK",
    c8398f: "ZKNJL",
    c82b59: "ZKWUK",
    c83f35: "ZKROW",
    c8000f: "ZKHBZ",
    c80d84: "ZKFWU",
    c80013: "ZKIEP",
    c811de: "ZKPDM",
    c827a6: "ZKNHB",
    c828d3: "ZKSKD",
    c82abe: "ZKECO",
    c80008: "ZKHPZ",
    "7c78b4": "VHX4M",
    "7c78b5": "VHX4N",
    "7c0462": "VHA5G",
  })
);

const overrides = new Map<string, DesignId>([
  ["ZKWAC", "tomahawk"],
  ["ZKSEA", "AGSH"],
  ["ZKEKE", "skyhawk"],
  ["ZKNSE", "cessna"],
  ["ZKTAC", "cessna"],
  ["ZKWUK", "cessna"],
  ["ZKLRF", "cessna"],
  ["ZKNJL", "cessna"],
  ["ZKMOB", "SVNH"],
  ["ZKIMZ", "G2CA"],
  ["ZKRMT", "PA18"],
  ["ZKRFB", "kingAir"],
  ["ZKTCC", "WT9"],
  ["ZKLCM", "RV6"],
  ["ZKWLF", "CL60"],
  ["ZKHUK", "AS50"],
  ["ZKIEP", "AS50"],
  ["ZKROW", "C510"],
  ["ZKHBZ", "EC35"],
  ["ZKFWU", "P46T"],
  ["ZKSKD", "C185"],
  ["ZKECO", "VL3"],
  ["ZKHPZ", "rescue"],
  ["ZKIGC", "rescue"],
  ["ZKIXC", "rescue"],
  ["ZKIXV", "rescue"],
  ["ZKGZO", "AS27"],
  ["ZKNHB", "a320"],
  ["ZKNNG", "a321"],
  ["VHA5G", "j320"],
  ["ZKEAV", "C208"],
]);

function registration(a: Identity) {
  const code =
    a.registration ||
    addresses.get(a.hex?.toLowerCase() ?? "") ||
    a.callsign ||
    "";

  return code.replace(/[-=]/g, "").trim().toUpperCase();
}

function qantas(a: Identity) {
  return registration(a) === "VHVYG" || /^(QFA|QF)\d/.test(a.callsign ?? "");
}

function rescueFlight(a: Identity) {
  const reg = registration(a);

  return (
    reg === "ZKIXS" ||
    reg === "ZKIXM" ||
    a.callsign?.trim().toUpperCase() === "CFL06"
  );
}

export function localDesign(
  aircraft: Identity & Pick<Aircraft, "type">
): DesignId | null {
  const reg = registration(aircraft);

  // The feed still labels the replacement ZK-IXS as a Hughes 500.
  if (rescueFlight(aircraft)) return "rescue";
  const known = overrides.get(reg);

  if (known) return known;

  if (/^VHX4[A-N]$/.test(reg)) return "a320";

  if (/^ZKNY[ORV]$/.test(reg)) return "P208";

  if (!aircraft.type) {
    if (/^(CFL05|CFL08|CFL35|AMD9)$/.test(reg)) return "rescue";

    if (reg === "WRR03") return "NH90";
  }

  if (reg === "ZKIWN") return "iwn";

  if (reg === "VHVYG") return "b738";

  if (reg === "VHVFV") return "j320";

  if (registrationIndex("kingAir", reg) >= 0) return "kingAir";

  if (registrationIndex("C208", reg) >= 0) return "C208";

  if (registrationIndex("caravan", reg) >= 0) return "caravan";

  const jetstar = /^(JST|JQ)\d/.test(aircraft.callsign ?? "");

  const type = aircraft.type?.trim().toUpperCase() ?? "";

  if (type === "B738" && qantas(aircraft)) return "b738";

  if (jetstar && (type === "A320" || type === "A20N")) return "j320";

  if (jetstar && (type === "A321" || type === "A21N")) return "j321";

  return null;
}

// Keep the glazing but omit the operator artwork on unidentified aircraft.
export function operatorPaint(
  id: DesignId,
  aircraft: Identity & Partial<Pick<Aircraft, "type">>
) {
  const reg = registration(aircraft);
  const { callsign } = aircraft;

  // A shared or category-only jet may carry an ANZ callsign. Check that
  // the type actually matches the operator artwork before applying it.
  if (aircraft.type !== undefined && overrides.get(reg) !== id) {
    const type = aircraft.type?.trim().toUpperCase();

    if (id === "a320" && type !== "A320" && type !== "A20N") return false;

    if (id === "a321" && type !== "A321" && type !== "A21N") return false;
  }

  switch (id) {
    case "tomahawk":
      return reg === "ZKWAC";
    case "skyhawk":
      return reg === "ZKEKE";
    case "b738":
      return qantas(aircraft);
    case "j320":
    case "j321":
      return true;
    case "iwn":
      return reg === "ZKIWN";
    case "rescue":
      return rescueFlight(aircraft) || !!callsign?.startsWith("WPR");
    case "kingAir":
      return registrationIndex(id, reg) >= 0;
    case "C208":
    case "caravan":
      return registrationIndex(id, reg) >= 0 || !!callsign?.startsWith("SDA");
    default:
      return (
        !!callsign?.startsWith("ANZ") || /^ZK(N[HNE]|O[JX]|M[CVZ])/.test(reg)
      );
  }
}
