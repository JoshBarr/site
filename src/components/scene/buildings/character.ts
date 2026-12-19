// Families of openings and finishes for the WCC character survey. Stored
// above the drawn bit in BLD3. Zero includes old tiles and unmatched lots.
export const STYLE = {
  unknown: 0,
  villa: 1,
  bay: 2,
  bungalow: 3,
  neoGeorgian: 4,
} as const;

export function surveyCode(style: string, storeys: number | null) {
  let family: number;

  if (style.includes("Bay Villa")) family = STYLE.bay;
  else if (style.includes("Bungalow") || style.startsWith("Arts and Crafts"))
    family = STYLE.bungalow;
  else if (style === "Inter-war Neo-Georgian") family = STYLE.neoGeorgian;
  else if (style.startsWith("Victorian ") || style.startsWith("Edwardian "))
    family = STYLE.villa;
  else return STYLE.unknown;

  return (
    family | ((storeys && storeys > 0 && storeys <= 15 ? storeys : 0) << 3)
  );
}

// Architectural cues for the artwork, never a construction date. Bit 7
// distinguishes an inferred post-war profile from the survey's low bits.
export const INFERRED = 128;
export const FORM = { state: 4, split: 5, stucco: 6, terrace: 7 } as const;

export function houseCode(
  area: number,
  width: number,
  height: number,
  pitch: number,
  roofDepth: number,
  complexity: number,
  roll: number
) {
  if (area < 42 || area > 440 || height < 3.15 || height > 13 || width < 3.4)
    return 0;
  const upper = height - Math.min(roofDepth * 0.72, 2.8);
  const floors = upper >= 8.2 ? 3 : upper >= 5.5 ? 2 : 1;
  const narrow = width < 7.8 || area < 93;
  const steep = pitch >= 26;
  const late = (form: number) => INFERRED | (floors << 3) | form;

  // Tall, narrow lots and long runs of shallow roofs read as townhouses.
  if (
    floors >= 2 &&
    (narrow || (pitch < 13 && (area / width > 21 || floors === 3)))
  )
    return late(FORM.terrace);

  if (pitch < 4 && area > 260) return 0;

  // A high hipped roof on a compact plan suggests the state-house type.
  // Keep a mix with earlier timber houses where silhouettes overlap.
  if (
    floors === 1 &&
    area <= 150 &&
    pitch >= 18 &&
    complexity <= 18 &&
    roll < 0.79
  )
    return late(FORM.state);

  if (steep && pitch < 48 && area < 225 && roll < 0.64)
    return (floors << 3) | (complexity > 24 ? STYLE.bay : STYLE.villa);

  if (floors === 1 && pitch >= 14 && area < 205 && roll < 0.68)
    return (1 << 3) | STYLE.bungalow;

  // Low parapets and articulated upper floors suggest plaster-era houses.
  if (
    floors >= 2 &&
    (pitch < 9 || (complexity > 28 && pitch < 24)) &&
    roll < 0.69
  )
    return late(FORM.stucco);

  if (floors === 1 && area < 115 && pitch < 8) return 0;

  return late(FORM.split);
}
