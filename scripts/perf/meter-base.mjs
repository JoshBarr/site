// What's left of the scene's pass as its parts go, for meter.mjs: each row
// hides everything in the ones before it as well.
const keep = (names) => `
  const rule = ${names ? `new RegExp(${JSON.stringify(names)})` : "null"};
  const found = [];
  let last = "";
  for (const o of C.scene.children) {
    if (o.isLight) continue;
    if (o.name) last = o.name;
    if (!rule || !rule.test(o.name || last)) found.push([o, o.visible]);
  }
  for (const [o] of found) Object.defineProperty(o, "visible", { configurable: true, get: () => false, set() {} });
  return () => { for (const [o, v] of found) { delete o.visible; o.visible = v; } };
`;

export default {
  "(nothing)": "return () => {};",
  "only sky": keep(null),
  "only terrain": keep("^terrain$"),
  "only buildings": keep("^buildings$"),
  "only terrain + buildings": keep("^(terrain|buildings)$"),
  "only terrain + buildings + sea": keep(
    "^(terrain|buildings|ocean|kept mirror|deep sea depth)$"
  ),
  "only terrain + buildings + sea + trees": keep(
    "^(terrain|buildings|ocean|kept mirror|deep sea depth|trees)$"
  ),
};
