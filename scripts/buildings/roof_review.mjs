import { readFile, writeFile } from "node:fs/promises";

export async function writeReview(out, report) {
  const page = await readFile(
    new URL("roof_review.html", import.meta.url),
    "utf8"
  );

  const data = JSON.stringify(report).replaceAll("<", "\\u003c");
  await writeFile(
    out + "/index.html",
    page.replace("/* REPORT */", () => data)
  );
  console.log("Review " + out + "/index.html");
}
