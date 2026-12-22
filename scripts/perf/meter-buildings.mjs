// What the buildings' shading is made of, for meter.mjs: nodes taken out of
// their materials one at a time, and which of their draws cost the most.
const drop = (keys) => `
  const root = C.scene.children.find((o) => o.name === "buildings");
  const materials = new Set();
  root?.traverse((o) => { for (const m of [o.material].flat()) if (m?.isNodeMaterial) materials.add(m); });
  if (!materials.size) return null;
  const was = [];
  for (const m of materials) for (const k of ${JSON.stringify(keys)}) { was.push([m, k, m[k]]); m[k] = null; m.needsUpdate = true; }
  return () => { for (const [m, k, v] of was) { m[k] = v; m.needsUpdate = true; } };
`;

// Hidden by which of the two materials they wear: the near one, with a
// normal of its own, or the far one.
const wearing = (near) => `
  const root = C.scene.children.find((o) => o.name === "buildings");
  const found = [];
  root?.traverse((o) => { if (o.isMesh && !!o.material.normalNode === ${near}) found.push([o, o.visible]); });
  if (!found.length) return null;
  for (const [o] of found) Object.defineProperty(o, "visible", { configurable: true, get: () => false, set() {} });
  return () => { for (const [o, v] of found) { delete o.visible; o.visible = v; } };
`;

export default {
  "(nothing)": "return () => {};",
  "near ones hidden": wearing(true),
  "far ones hidden": wearing(false),
  "m: emissive": drop(["emissiveNode"]),
  "m: normal": drop(["normalNode"]),
  "m: roughness": drop(["roughnessNode"]),
  "m: ao": drop(["aoNode"]),
  "m: colour + rough": drop(["colorNode", "roughnessNode"]),
  "m: all nodes": drop([
    "emissiveNode",
    "normalNode",
    "roughnessNode",
    "aoNode",
    "colorNode",
  ]),
};
