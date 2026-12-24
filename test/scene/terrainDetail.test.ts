import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { terrainDetail } from "../../src/components/scene/terrain/detail";

it("keeps the original terrain detail and its separately filtered tone byte-exact", () => {
  const { data, tone } = terrainDetail(256);
  expect(createHash("sha256").update(data).digest("hex")).toBe(
    "2da2b2f6aafabc17ba523f7789ade706da0e2fadafbef47610e4a6209989c3df"
  );
  expect(tone.length).toBe(256 * 256);
  expect(tone.every((byte, i) => byte === data[i * 4 + 3])).toBe(true);
});
