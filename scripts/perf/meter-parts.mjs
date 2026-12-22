// Switches for meter.mjs: parts of the scene hidden, passes held as they
// were last drawn, and materials swapped for a flat one, which keeps what
// a part covers and takes away only its shading.
const hide = (source) => `
  const rule = new RegExp(${JSON.stringify(source)});
  const found = [];
  let last = "";
  for (const o of C.scene.children) {
    if (o.isLight) continue;
    if (o.name) last = o.name;
    if (rule.test(o.name || last)) found.push([o, o.visible]);
  }
  if (!found.length) return null;
  for (const [o] of found) Object.defineProperty(o, "visible", { configurable: true, get: () => false, set() {} });
  return () => { for (const [o, v] of found) { delete o.visible; o.visible = v; } };
`;

const hold = (get, key) => `
  const node = ${get};
  if (!node) return null;
  const own = Object.hasOwn(node, "${key}"), was = node["${key}"];
  node["${key}"] = () => true;
  return () => { if (own) node["${key}"] = was; else delete node["${key}"]; };
`;

const shadow = (name) => `
  const s = C.shadows?.${name};
  if (!s) return null;
  const auto = s.autoUpdate;
  s.autoUpdate = false;
  Object.defineProperty(s, "needsUpdate", { configurable: true, get: () => false, set() {} });
  return () => { delete s.needsUpdate; s.needsUpdate = true; s.autoUpdate = auto; };
`;

export default {
  "(nothing)": "return () => {};",
  "o: sea": hide("^(ocean|kept mirror|deep sea depth)$"),
  "o: terrain": hide("^terrain$"),
  "o: buildings": hide("^buildings$"),
  "o: trees": hide("^trees$"),
  "o: shrubs": hide("^shrubs$"),
  "o: fences": hide("^fences$"),
  "o: power": hide("towers$|^power lines$|^Cook Strait cables$"),
  "o: roads traffic": hide("^(roads|signs|tunnel cutaway|road tunnels)$"),
  "o: trains buses": hide(
    "rail|train|carriage|locomotive|level crossing|bus|cable car"
  ),
  "o: ships marinas": hide(
    "^(ships|ship trails|ship lights|detailed ships)$|moored|^pontoons$|^breakwaters$"
  ),
  "o: landmarks": hide(
    "turbine|lattice tower|crane|container yard|lighthouse|playground|fountain|stadium|obstruction|airfield"
  ),
  "o: aircraft birds": hide(
    "jet|turboprop|^twins$|light aircraft|helicopter|prop|rotor|flight trails|aircraft lights|^detailed |bird|kerer|k.k.|geese|pigeon|heron|gull"
  ),
  "o: far land lakes": hide("^(lakes|rivers|South Island)$"),
  "p: scene pass": hold("C.scenePass", "updateBefore"),
  "p: cloud march": hold("C.clouds", "updateBefore"),
  "p: cloud history": hold("C.history", "updateBefore"),
  "p: cloud blur": hold("C.soft", "updateBefore"),
  "p: haze volume": hold("C.volume", "update"),
  "p: sun map": hold("C.sunMap", "update"),
  "p: sea waves": hold("C.sea?.simulation", "update"),
  "p: sea mirror": hold("C.sea?.mirror", "updateBefore"),
  "p: bloom": hold("C.glow", "updateBefore"),
  "p: building AO":
    "const a = C.ao; if (!a?.on) return null; a.on = false; return () => { a.on = true; };",
  "p: near shadow": shadow("near"),
  "p: mid shadow": shadow("mid"),
  "p: live shadow": shadow("live"),
};
