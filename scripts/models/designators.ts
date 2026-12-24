import sharp from "sharp";

// Stroke outlines in a 10 x 16 cell. Reproducible on hosts without fonts.
const glyphs = new Map(
  Object.entries({
    "0": "M5 0 Q10 0 10 5 V11 Q10 16 5 16 Q0 16 0 11 V5 Q0 0 5 0Z",
    "1": "M2 3 L5 0 V16 M1 16 H9",
    "2": "M0 5 Q0 0 5 0 Q10 0 10 4 Q10 6 7 9 L0 16 H10",
    "3": "M0 4 Q0 0 5 0 Q10 0 10 4 Q10 8 5 8 H3 M5 8 Q10 8 10 12 Q10 16 5 16 Q0 16 0 12",
    "4": "M8 16 V0 L0 11 H10",
    "5": "M10 0 H1 L0 8 Q3 6 5 6 Q10 6 10 11 Q10 16 5 16 Q0 16 0 12",
    "6": "M10 3 Q9 0 5 0 Q0 0 0 8 V11 Q0 16 5 16 Q10 16 10 11 Q10 6 5 6 Q0 6 0 11",
    "7": "M0 0 H10 L3 16",
    "8": "M5 8 Q0 8 0 4 Q0 0 5 0 Q10 0 10 4 Q10 8 5 8 Q0 8 0 12 Q0 16 5 16 Q10 16 10 12 Q10 8 5 8",
    "9": "M0 13 Q1 16 5 16 Q10 16 10 8 V5 Q10 0 5 0 Q0 0 0 5 Q0 10 5 10 Q10 10 10 5",
    L: "M0 0 V16 H10",
    C: "M10 4 Q10 0 5 0 Q0 0 0 5 V11 Q0 16 5 16 Q10 16 10 12",
    R: "M0 16 V0 H5 Q10 0 10 4 Q10 8 5 8 H0 M5 8 L10 16",
  })
);

export function runwayNumbers(names: [string, string]) {
  const paths = names.flatMap((name, i) => {
    if (!/^(0[1-9]|[12][0-9]|3[0-6])[LCR]?$/.test(name))
      throw Error("Invalid runway " + name);

    return Array.from(
      name,
      (c, k) =>
        `<path transform="translate(${i * 320} 0) scale(${320 / (16 * name.length)} 19) translate(${16 * k + 3} 2)" d="${glyphs.get(c)}"/>`
    );
  });

  const svg = `<svg width="640" height="384" xmlns="http://www.w3.org/2000/svg"><rect width="640" height="384"/><g fill="none" stroke="white" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="square">${paths.join("")}</g></svg>`;

  return sharp(Buffer.from(svg)).removeAlpha().png().toBuffer();
}
