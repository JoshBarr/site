// What each surface's own shading costs, for meter.mjs: its materials' nodes
// taken out, all or one at a time, with the lighting, haze and geometry left.
const drop = (rule, keys) => `
  const rule = new RegExp(${JSON.stringify(rule)});
  const materials = new Set();
  let last = "";
  for (const root of C.scene.children) {
    if (root.name) last = root.name;
    if (!rule.test(root.name || last)) continue;
    root.traverse((o) => { for (const m of [o.material].flat()) if (m?.isNodeMaterial && o.layers.mask & 1) materials.add(m); });
  }
  if (!materials.size) return null;
  const was = [];
  for (const m of materials) for (const k of ${JSON.stringify(keys)}) { if (!m[k]) continue; was.push([m, k, m[k]]); m[k] = null; m.needsUpdate = true; }
  if (!was.length) return null;
  return () => { for (const [m, k, v] of was) { m[k] = v; m.needsUpdate = true; } };
`;

const all = [
  "emissiveNode",
  "normalNode",
  "roughnessNode",
  "aoNode",
  "colorNode",
];

export default {
  "(nothing)": "return () => {};",
  "m: buildings, all": drop("^buildings$", all),
  "m: buildings, emissive": drop("^buildings$", ["emissiveNode"]),
  "m: buildings, ao": drop("^buildings$", ["aoNode"]),
  "m: buildings, normal": drop("^buildings$", ["normalNode"]),
  "m: terrain, all": drop("^terrain$", all),
  "m: terrain, emissive": drop("^terrain$", ["emissiveNode"]),
  "m: terrain, ao": drop("^terrain$", ["aoNode"]),
};
