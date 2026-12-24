// Build a self-contained comparison from the two fixed camera runs.
import { readFile, writeFile } from "node:fs/promises";
import { streetViews } from "./views.mjs";

const detail = process.argv.includes("--detail");
const city = process.argv.includes("--city");
const junctions = process.argv.includes("--junctions");
const upland = process.argv.includes("--upland");
const bridges = process.argv.includes("--bridges");
const updated = detail || junctions || upland || bridges;

const grading = process.argv.includes("--grading");

const [
  before = "street-before",
  after = "street-final",
  base = "http://localhost:3000",
] = process.argv
  .slice(2)
  .filter(
    (arg) =>
      ![
        "--bridges",
        "--grading",
        "--city",
        "--detail",
        "--junctions",
        "--upland",
      ].includes(arg)
  );

const root = ".cache/shots";

async function frame(run, name) {
  const file = await readFile(root + "/" + run + "/" + name + ".png");

  return "data:image/png;base64," + file.toString("base64");
}

const views = [];

for (const { name, label, query } of streetViews) {
  if (bridges !== name.startsWith("bridge-")) continue;

  if (upland !== name.startsWith("upland-")) continue;

  if (junctions !== name.startsWith("join-")) continue;

  if (detail !== name.startsWith("detail-")) continue;

  if (city !== name.startsWith("city-")) continue;

  if (grading && !/^(owen|inglis|bolton)-/.test(name)) continue;

  if (!grading && /^(inglis|bolton)-/.test(name)) continue;
  const old = await frame(before, name);
  const fresh = await frame(after, name);
  views.push({ label, old, fresh, url: base + "/scene?" + query });
}

const page = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Wellington · Street study</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;max-width:1328px;padding:24px;background:#141616;color:#e9eeee;font:15px/1.45 system-ui,sans-serif}
header,nav,.compare,.links{display:flex;align-items:center;gap:12px;flex-wrap:wrap}header,.compare{justify-content:space-between}
h1{font-size:clamp(24px,4vw,36px);letter-spacing:-.04em;line-height:1.1;margin:0}
small,footer{font-size:13px;color:#b5bdbd}small{letter-spacing:.12em;font-family:monospace;text-transform:uppercase}
nav{margin:18px 0 12px}select,button{background:#292d2e;color:inherit;border:1px solid #414748;font:inherit;border-radius:7px;padding:8px 12px;cursor:pointer}
select{max-width:100%}button:hover,select:hover{border-color:#b0c3c0}
figure{margin:0;position:relative;aspect-ratio:1.6;overflow:hidden;border-radius:7px;background:#212424;--cut:50%}
img{width:100%;height:100%;position:absolute;inset:0}
#left{clip-path:inset(0 calc(100% - var(--cut)) 0 0)}
#divider{position:absolute;left:var(--cut);top:0;height:100%;border-left:2px solid #adf9df;pointer-events:none}
#divider:after{content:"↔";display:grid;place-items:center;position:absolute;top:50%;transform:translate(-52%,-50%);width:34px;height:34px;border-radius:50%;background:#adf9df;color:#18211e;font-size:23px}
#drag{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:ew-resize;margin:0}
figure:focus-within{outline:2px solid #adf9df}
.compare{margin:12px 0}.links{margin-left:auto}a{color:#a4e8d5;text-underline-offset:3px}
footer{margin-top:18px;border-top:1px solid #38403e;padding:14px 0}
@media(max-width:590px){body{padding:12px}nav,.compare{gap:6px}button,select{font-size:14px;padding:7px}.links{margin-left:0}}
</style>
<header><h1>Wellington streets</h1><small>${bridges ? "Overbridges" : upland ? "Kelburn Viaduct" : junctions ? "Side street junctions" : detail ? "Frontages and markings" : city ? "Citywide · WCC" : grading ? "WCC grading · Three sites" : "Four sites"} · ${views.length} views</small></header>
<nav><button id="back" aria-label="Previous view">←</button><select id="pick" aria-label="View"></select><button id="next" aria-label="Next view">→</button>
<div class="links"><a id="scene">Current scene ↗</a></div></nav>
<figure id="pair">
<img id="right" alt="Updated street"><img id="left" alt="Original street">
<div id="divider"></div>
<input id="drag" type="range" min="0" max="100" value="50" aria-label="Percentage of original scene shown">
</figure>
<div class="compare"><button data-pos="100">${updated ? "Previous WCC" : "Original"}</button><button data-pos="50">Split view</button><button data-pos="0">${updated ? "Updated" : "Current"}</button>
<small id="counter" aria-live="polite"></small></div>
<footer>Drag the divider to compare the same camera and light. Local scene links require the development server.<br>
Carriageways, kerbs and footpaths adapted from <a href="https://data-wcc.opendata.arcgis.com/">Wellington City Council</a> (CC BY 4.0). Terrain from LINZ. © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>.</footer>
<script>
const views=${JSON.stringify(views).replaceAll("<", "\\u003c")};
const el=id=>document.getElementById(id);
const pick=el("pick"),drag=el("drag");
views.forEach(({label},i)=>pick.add(new Option(label,i)));
function show(value){
 const i=(value+views.length)%views.length;
 pick.selectedIndex=i;
 const view=views[i];
 el("left").src=view.old;
 el("right").src=view.fresh;
 el("scene").href=view.url;
 el("counter").textContent=(i+1)+" / "+views.length;
}
function move(p){
 drag.value=p;
 el("pair").style.setProperty("--cut",p+"%");
 el("divider").hidden=p==0||p==100;
}
drag.oninput=()=>move(drag.value);
pick.onchange=()=>show(pick.selectedIndex);
el("next").onclick=()=>show(pick.selectedIndex+1);
el("back").onclick=()=>show(pick.selectedIndex-1);
document.querySelectorAll("[data-pos]").forEach(b=>b.onclick=()=>move(b.dataset.pos));
show(0);
</script>
</html>`;

await writeFile(
  root +
    (bridges
      ? "/street-bridges.html"
      : upland
        ? "/street-upland.html"
        : junctions
          ? "/street-junctions.html"
          : detail
            ? "/street-frontages.html"
            : city
              ? "/street-city.html"
              : grading
                ? "/street-grading.html"
                : "/street-pilot.html"),
  page
);
