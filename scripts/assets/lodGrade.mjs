// Shared by the CLI and the standalone review. The measurements stay fixed
// when the reviewer tries a different tolerance.
export const tolerances = {
  edge95: 0.75,
  edgeMax: 2,
  coverage: 0.15,
  colour: 0.08,
  emission: 0.3,
};

export function failures(metrics, budget = tolerances) {
  return Object.entries(budget)
    .filter(([key, limit]) => (metrics[key] ?? 0) > limit)
    .map(([key]) => key);
}

// Only the consecutive prefix of passing sizes supports a cut. A later
// pass after an earlier failure may just be better subpixel alignment.
export function recommendation(samples, daylight = false) {
  if (!samples.length) throw Error("Empty sweep");
  let largest = null;

  for (const sample of samples) {
    if (sample.failed.some((key) => !daylight || key !== "emission"))
      return { largest, firstFailure: sample.pixels };
    largest = sample.pixels;
  }

  return { largest, firstFailure: null };
}

export function grade(cut, budget) {
  const samples = cut.samples.map((sample) => {
    const cases = sample.cases.map((entry) => ({
      ...entry,
      failed: failures(entry.metrics, budget),
    }));

    const failed = [...new Set(cases.flatMap((entry) => entry.failed))];

    return { ...sample, cases, failed };
  });

  return {
    ...cut,
    samples,
    ...recommendation(samples),
    daylight: recommendation(samples, true),
  };
}
