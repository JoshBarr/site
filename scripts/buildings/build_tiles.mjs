// Builds public/buildings: Wellington's buildings as low-poly tiles for the
// homepage scene, on the terrain's quadtree so they stream the same way.
//
//   node scripts/buildings/build_tiles.mjs
//
// Source: Wellington City Council's 3D building models, captured Jan-Mar 2022
// (© Wellington City Council and AAM Ltd, CC BY 4.0), read from the
// council's I3S scene services. Ground heights come from public/terrain, so
// run build_tiles.py first. Downloads are cached in .cache/buildings.
//
// Past the city (Porirua, the Hutt, Wainuiomata) there are no models; there,
// OpenStreetMap and LINZ building outlines are extruded to
// heights from the lidar (build_footprints.py, which writes
// .cache/buildings/footprints.json), with the roof the 1m lidar shows where
// fit_roofs.mjs could read one (.cache/buildings/roofs.json: single-pitch,
// gabled or hipped, see roofs.mjs) and flat where not. They're all
// suburban, and left out wherever the council's models stand.
//
// The council's models take in some of the cable car's own structures: its
// upper line as one long block, and the shelter at Talavera. The scene lays
// the line itself, and those would cover the cars, so anything that's
// nearly all on its track (public/rail/cablecar.json, so build that first)
// is left out.
//
// They take in the motorway's own structures too: the Thorndon overbridge
// as four solid blocks, the Ngauranga flyovers, the viaducts through
// Shell Gully. The scene lays the highways itself (public/roads/roads.json,
// so build that first), lanes, traffic and decks at the lidar's heights,
// and a block there buries them: any model with a stretch of its roof on a
// highway's lanes, at the road's level, is left out. So is a sign gantry,
// a small model mostly over the lanes (the scene draws its own). A bridge
// that crosses over a highway is well above it, and stays.
//
// OpenStreetMap has some of the lighthouses as buildings too (Baring Head's
// tower, Point Halswell's), and the scene draws its own there
// (src/components/scene/landmarks): any small building with its roof over
// a lighthouse's site is left out.
//
// The council modelled some of Transpower's towers too (eighteen, most of
// them round Wilton), each a solid block as tall as the tower, and two of
// the gantries in Wilton's switchyard; the scene draws its own
// (src/components/scene/power, from grid.ts, so run the power step first):
// any tall model with all its roof within a tower's reach of one is left
// out.
//
// The council modelled Queens Wharf's level-luffing crane into the shed
// beside it (a tall wedge), and the scene draws its own cranes there too:
// any piece of a model's roof lying wholly within a crane's reach is cut
// out of it.
//
// Generate the walls and inset eaves from the simplified roof. Remove
// projecting slabs before extrusion so their front edges never grow walls
// across the pavement. Batch them back into the same tile afterwards.
//
// Output (public/buildings/):
//   manifest.json          levels, per-tile bounds, vertex encoding
//   {z}/{x}/{y}.bin        one tile: meshopt-compressed vertices and indices
//
// Levels are terrain quadtree levels: every building is in each level whose
// filter it passes, in the tile under its centre, so a tile's buildings are
// exactly its children's (less the ones too small to keep) and the client
// can swap between them. Every building is also a light, for night: a
// point, or a stack of them up a tall one. The ones a level leaves out are
// only that, so the city's glow doesn't end where the finest tiles do; the
// ones it draws hand over from their windows once those are too small to see.
//
// Tile file, little-endian: u32 magic "BLD3", vertexCount, indexCount,
// indexSize (2 or 4), vertexBytes, indexBytes, lightCount, lightBytes; the
// encoded vertex buffer, the encoded index buffer and the encoded lights,
// each padded to 4 bytes.
//
// Vertex: six u16, all unsigned and normalised:
//   x, z     world position across the tile's bounds (manifest)
//   rel      height above the building's ground, metres (encoding.rel)
//   delta    DEM height here less the building's ground (encoding.rel)
//            On panes this carries an id, width flag and two corner bits.
//   ground   Low 13 bits hold the DEM height under the building's centre
//            (encoding.ground). Bit 13 marks a measured tower. High two
//            bits select its pattern or ordinary, surround, window, door.
//   seed     random per building in the low 5 bits; how pale its walls are
//            in the next 5 and its roof in the 5 after, both from photos (see
//            seedOf); the top bit marks a building with no windows to light
//            (see windowless). The low 10 together are its chance: what
//            anything the client makes up about it is hashed from.
// The terrain is drawn exaggerated, so the client places a vertex at
// ground * verticalScale + rel, and it's rel - delta * verticalScale above
// the drawn ground.
//
// Light: eight u16, unsigned:
//   x, z     the building's centre across the tile's bounds, normalised
//   ground   as for vertices (encoding.ground), normalised
//   height   the light's, above ground (encoding.rel), normalised
//   seed     as for vertices
//   wall     wall area it stands for, at the finest level, m²
//   top      roof height above ground (encoding.rel), normalised
//   flags    bit 0 if drawn, then 3 bits of survey family and 4 of storeys

import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import zlib from "node:zlib";
import draco3d from "draco3d";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { ShapeUtils, Vector2 } from "three";
import { ROOF, wingRoofs, wingsOf } from "./roofs.mjs";
import { createGroundSampler, fromWebMercator, toNztm } from "../lib/geo.mjs";
import {
  BARING_HEAD,
  LUFFING_CRANE,
  PENCARROW,
  PENCARROW_LOWER,
  POINT_HALSWELL,
  TRIPOD_CRANE,
} from "../../scripts/cities/wellington/sites.ts";
import {
  extractAwnings,
  attachAwnings,
  clearFootpath,
  triangleNormal,
  roofAbove,
} from "./awnings.mjs";
import {
  findGables,
  protectJoins,
  keepFootprints,
  gableFace,
} from "./eaves.mjs";
import {
  chimneyFaces,
  ROOF_MIN_NZ,
  simplifyRoof,
} from "./roof_simplification.mjs";
import { windowRows, encodeWindows } from "./window_tiles.mjs";
import { recoveryFor, sourceShell } from "./roof_recovery.mjs";
import { everyWall, withWalls } from "./open_roof.mjs";
import { mappedWall, towerWall } from "./openings.mjs";
import { BUILT, isGone, withoutLost } from "./since.mjs";
import { closeMesh, createNeighbours } from "./close_mesh.mjs";
import { TRIM, TRIM_END } from "./shell.mjs";
import { closeMeshes } from "./close_pool.mjs";
import {
  STYLE,
  houseCode,
  surveyCode,
} from "../cities/wellington/character.ts";
import { STRUCTURES } from "../cities/wellington/grid.ts";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../.."
);

const TERRAIN = path.join(ROOT, "public/terrain");

// BUILDINGS_OUT builds somewhere else, to compare or swap in whole.
const OUT_DIR = process.env.BUILDINGS_OUT
  ? path.resolve(process.env.BUILDINGS_OUT)
  : path.join(ROOT, "public/buildings");

const CACHE_DIR = path.join(ROOT, ".cache/buildings");
const FOOTPRINTS = path.join(CACHE_DIR, "footprints.json");
const CHARACTER = path.join(CACHE_DIR, "character.json");
const ROOF_TONES = path.join(CACHE_DIR, "roof_tones.json");
const WALL_TONES = path.join(CACHE_DIR, "wall_tones.json");
const ROOFS = path.join(CACHE_DIR, "roofs.json");
const CABLE_CAR = path.join(ROOT, "public/rail/cablecar.json");
const ROADS = path.join(ROOT, "public/roads/roads.json");

// The terrain step's OpenStreetMap streets, as it fetched them.
const STREETS = path.join(ROOT, ".cache/terrain/osm_roads.json");
const RAIL = path.join(ROOT, "public/rail/network.json");

/**
 * A building with this share of its roof within `ON_TRACK` m of the cable
 * car's track is the line's, not a building beside it.
 */
const ON_TRACK = 5;
const ON_TRACK_SHARE = 0.9;

/**
 * A model with this much roof (m², in plan) within `BESIDE_LANES` m of a
 * highway's lanes and `ROAD_LEVEL` m of its surface is the highway's own
 * structure. The models' roofs are a few big triangles, placed by their
 * centres, so this is coarse: but the highway's are thousands of m², and
 * no other building has 50.
 */
const HIGHWAY_ROOF = 500;
const BESIDE_LANES = 3;
const ROAD_LEVEL = 3;

/**
 * A model smaller than `HIGHWAY_ROOF` with this share of its roof over a
 * highway's lanes, and above them, is a sign gantry: the council models
 * them as solid strips across the road, which walls dropped to the ground
 * make into a block the traffic drives through. The four modelled have
 * half or more of their roofs over the lanes (5–15 m up); the next most,
 * a building whose eaves reach the kerb, has a tenth. The scene draws the
 * gantries itself (traffic/signs).
 */
const GANTRY_SHARE = 0.35;

/**
 * Over a highway's lanes or a railway's track (out of the tunnels) and
 * `SHOULDER` m past them, a model's walls stop `DECK_DEPTH` under its roof,
 * where that's `DECK_CLEARANCE` or more above the road or rails. The
 * council's overbridges, road and rail, are roofs with walls to the ground
 * like any building's: solid blocks across the lanes and tracks. Cut,
 * they're decks on abutments, with an underside. The depth is a guess.
 * Walls are cut in `WALL_STEP` m steps, so their foot follows the edge.
 */
const SHOULDER = 1.5;
const DECK_DEPTH = 1.5;
const DECK_CLEARANCE = 5;
const WALL_STEP = 1;

/**
 * A model with this share of its roof over the lanes or tracks is a
 * bridge: no windows, and no lights at night.
 */
const BRIDGE_SHARE = 0.1;

/**
 * OpenStreetMap's bridges in the council's city: ways tagged as on one,
 * roads, paths and railways, and the outlines drawn of some
 * (man_made=bridge). Cached; delete the file to fetch them again.
 */
const BRIDGES = path.join(CACHE_DIR, "osm_bridges.json");

const BRIDGES_QUERY = `
[out:json][timeout:180][bbox:-41.37,174.60,-41.13,174.92];
(
  way[bridge][bridge!=no][highway];
  way[bridge][bridge!=no][railway];
  way[man_made=bridge];
  relation[man_made=bridge];
);
out tags geom;`;

const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

/**
 * How far from a mapped bridge's centreline a roof counts as the bridge's,
 * m: a path's, a service road's, a street's, a railway's. Narrower than
 * most are, so the shares below are of what's surely the bridge.
 */
const SPAN_HALF = { path: 2, service: 2.5, street: 4, rail: 3 };

/**
 * A model with this share of its roof on OpenStreetMap's bridges, and
 * `SPAN_ROOF` m² of it, `SPAN_ABOVE` m or more over the ground, is the
 * bridge's own: the Kelburn viaduct, the Aotea Quay overbridge, the
 * pedestrian bridges. It's all deck: its walls are cut wherever
 * its roof is `SPAN_CLEARANCE` m or more above the ground under it, whatever
 * that is (a gully, a stream, the sea), and stand where the ground comes up
 * to it, as abutments. The share's low because the ways are counted
 * narrow: of the models at it and over, the one that wasn't a bridge by
 * name (2026-12-12) was 40 m of building a walkway runs into, which
 * `SPAN_TALL`, m from a model's lowest point to its highest, leaves out.
 */
const SPAN_SHARE = 0.25;
const SPAN_TALL = 25;
const SPAN_ROOF = 30;
const SPAN_ABOVE = 2.5;
const SPAN_CLEARANCE = 3;

/** The spacing of the ground heights kept under a bridge's model, m. */
const SPAN_GROUND = 2;

/** Half a railway track's width, m, from its centreline. */
const TRACK_HALF = 1.5;

/**
 * How far from a railway bridge's centreline its deck reaches, m: a model
 * there with its roof at the track's level is the bridge, and is all deck,
 * whatever's under it. Wide enough for a double track and its parapets; a
 * guess.
 */
const BRIDGE_HALF = 6;

/**
 * Kerb to kerb, m, by OpenStreetMap's class of street, where it gives no
 * width: the terrain's own guesses (scripts/terrain/build_tiles.py
 * ROAD_WIDTHS and road_width), so a deck clears what's painted under it.
 */
const STREET_WIDTHS = {
  motorway: 9,
  trunk: 8.5,
  primary: 11,
  secondary: 10,
  tertiary: 9,
  unclassified: 6,
  residential: 7,
  living_street: 5,
  busway: 7,
  pedestrian: 6,
};

const STREET_LINK = 5.5;
const STREET_LANE = 3.3;

/** Squares the streets' segments are looked up by, m. */
const STREET_CELL = 25;

/**
 * A model with this much of its roof (m², in plan) over streets' kerb to
 * kerb, `DECK_CLEARANCE` or more above them, and that share of its roof
 * there, is a bridge over the street: the City to Sea bridge over Jervois
 * Quay, the footbridges. Its walls are cut over the street as over a
 * highway's lanes. A share, so that a tower with a lane through it, or a
 * skybridge to its neighbour, keeps its walls: cut along a street that
 * OpenStreetMap has a few metres out, it would hang in the air.
 */
const STREET_ROOF = 30;
const STREET_ACROSS = 0.6;
const STREET_SHARE = 0.15;

/** Highway lanes, m, as build_roads.mjs has them: open road, and town. */
const LANE = 3.5;
const TOWN_LANE = 3.2;

/**
 * A footprint whose centre is in a cell of this size (m) that a council model
 * reaches is already modelled.
 */
const MODELLED_CELL = 20;

const SERVICE_ROOT =
  "https://tiles.arcgis.com/tiles/CPYspmTk3abe6d7i/arcgis/rest/services";

/**
 * The city's wards. Lambton is the CBD, Thorndon, Te Aro, Kelburn, Oriental
 * Bay and Mt Vic; the rest are suburbs, which only show up close.
 */
const SERVICES = [
  { name: "Lambton_Ward_3D_Buildings_Untextured" },
  { name: "Northern_Ward_3D_Buildings_Untextured", suburban: true },
  { name: "Onslow_Western_Ward_3D_Buildings_Untextured", suburban: true },
  { name: "Eastern_Ward_3D_Buildings_Untextured", suburban: true },
  { name: "Southern_Ward_3D_Buildings_Untextured", suburban: true },
];

/**
 * Detail per level. `error` is the roof simplifier's tolerance in metres;
 * buildings with less roof than `minArea` m² are left out (the terrain
 * already shades footprints), as are roof islands under `islandArea`.
 * Suburban buildings need `suburbMinArea`: keep house-sized blocks at level 6
 * and large buildings (hospitals, malls, terminals) at level 5.
 */
const LODS = [
  { level: 5, error: 4, minArea: 400, suburbMinArea: 1000, islandArea: 60 },
  { level: 6, error: 2, minArea: 120, suburbMinArea: 110, islandArea: 15 },
  { level: 7, error: 0.75, minArea: 0, suburbMinArea: 0, islandArea: 1.5 },
];

/** Triangles this close to the building's base are its floor. */
const FLOOR_TOLERANCE = 0.3;

/** Walls reach this far below the lowest ground under the building. */
const WALL_SINK = 2;

/**
 * A wall is left out when there's roof this far past its edge, no more than
 * 5 cm below it, at every probe HIDDEN_SPACING apart along it.
 */
const HIDDEN_PROBE = 0.03;
const HIDDEN_SPACING = 0.5;

/**
 * Eaves, on the finest level: the walls stand EAVE in from a sloping roof's
 * edge (the outline the council's models and LINZ's footprints have is the
 * roof's, seen from above), or EAVE_SHARE of a short edge, and none under
 * one shorter than EAVE_MIN_EDGE (a jog in the outline); a corner where
 * the walls meet at a sharp angle moves no more than EAVE_MITRE times that.
 * The eave's underside slopes from the roof's edge to the wall's top, a
 * FASCIA below it, and faces down, taking the roof's tone. With
 * EAVES_FASCIA=1 it's a fascia and a soffit instead (twice the triangles,
 * about 0.2 ms more of the GPU over Newtown, 2026-12-01, for a slightly
 * crisper edge): a FASCIA deep, its foot out FASCIA_FLARE: enough off
 * upright that the material gives it no windows, not so far as to give it
 * the roof's tone (material.ts: |normal.y| about 0.3), and facing a little
 * up, to the sky, so it shows as a pale line along the roof's edge; then a
 * soffit back to the wall, which faces down and takes the roof's tone. A roof flatter than EAVE_FLAT (|normal.z|,
 * about 4°) has a parapet, not eaves; nor do buildings taller than
 * EAVE_MAX_HEIGHT, m.
 */
const EAVE = 0.5;
const EAVE_SHARE = 0.3;
const EAVE_MIN_EDGE = 1.2;
const EAVE_MITRE = 2.5;
const FASCIA = 0.2;
const FASCIA_FLARE = 0.065;
const EAVE_FLAT = 0.9976;
const EAVE_MAX_HEIGHT = 40;

/** EAVES_FASCIA=1: a fascia and a soffit under each eave, not one face. */
const EAVES_BEVEL = process.env.EAVES_FASCIA !== "1";

/** Slack for the terrain's vertical exaggeration on sloping sites. */
const MAX_VERTICAL_SCALE = 1.3;

/**
 * Low and broad (stadium, port sheds, warehouses, big-box shops): blank
 * walls, so no lit windows at night. Under this height for its footprint's
 * width, with at least this much roof (m²).
 */
const WINDOWLESS_ASPECT = 0.3;
const WINDOWLESS_MIN_AREA = 1000;
const WINDOWLESS_BIT = 0x8000;

/** With the ground's height under a corner that's trim: as in seed.ts. */
const TRIM_BIT = 0x8000;
const TRIM_END_BIT = 0x4000;

/**
 * The seed's other bits: a building's own chance, then its walls' tone and
 * its roof's from the photos, darkest to palest. A roof's are from 1.
 */
const CHANCES = 32;
const WALL_TONE_SHIFT = 5;
const ROOF_TONE_SHIFT = 10;

function windowless({ area, top, base, bridge }) {
  return (
    bridge ||
    (area >= WINDOWLESS_MIN_AREA &&
      top - base < WINDOWLESS_ASPECT * Math.sqrt(area))
  );
}

const LIGHT_BYTES = 16;

/**
 * A building's light sits halfway up it; a tall one gets one every this
 * many metres up instead, so it reads as tall from afar.
 */
const LIGHT_SPACING = 14;

/** A building as lights, sharing out its wall. */
function buildingLights(building, shift, drawn, toWorld) {
  const top = building.top + shift - building.ground;
  const count = Math.max(1, Math.round(top / LIGHT_SPACING));
  const world = toWorld(...building.centre);

  return Array.from({ length: count }, (_, i) => ({
    building,
    world,
    height: ((i + 0.5) / count) * top,
    wall: building.wall / count,
    top,
    drawn,
  }));
}

const ENCODING = {
  rel: { min: -100, range: 655.35 },
  ground: { min: -50, range: 6553.5 },
};

// --- Fetching ---

async function fetchCached(url, file) {
  if (existsSync(file)) return readFile(file);
  const response = await fetch(url);

  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  let body = Buffer.from(await response.arrayBuffer());

  // ArcGIS serves some resources gzipped without saying so.
  if (body[0] === 0x1f && body[1] === 0x8b) body = zlib.gunzipSync(body);
  await writeFile(file, body);

  return body;
}

async function loadNodes(service) {
  const layerUrl = `${SERVICE_ROOT}/${service}/SceneServer/layers/0`;
  const dir = path.join(CACHE_DIR, service);
  await mkdir(dir, { recursive: true });
  const nodes = [];

  for (let page = 0; ; page++) {
    const body = await fetchCached(
      `${layerUrl}/nodepages/${page}`,
      path.join(dir, `nodepage-${page}.json`)
    ).catch(() => null);

    const parsed = body && JSON.parse(body);

    if (!parsed?.nodes) {
      // Past the last page; don't keep the error response.
      await rm(path.join(dir, `nodepage-${page}.json`), { force: true });
      break;
    }

    nodes.push(...parsed.nodes);
  }

  const leaves = nodes.filter((n) => !n.children?.length && n.mesh);

  return { layerUrl, dir, leaves };
}

async function inBatches(items, size, fn) {
  const results = [];

  for (let i = 0; i < items.length; i += size) {
    results.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  }

  return results;
}

// --- Decoding ---

const draco = await draco3d.createDecoderModule({});

/** Positions, per-vertex feature index, feature ids and triangles. */
function decodeDraco(buf) {
  const decoder = new draco.Decoder();
  const buffer = new draco.DecoderBuffer();
  buffer.Init(
    new Int8Array(buf.buffer, buf.byteOffset, buf.byteLength),
    buf.byteLength
  );
  const mesh = new draco.Mesh();
  const status = decoder.DecodeBufferToMesh(buffer, mesh);

  if (!status.ok()) throw new Error(status.error_msg());

  const readFloats = (attr, components) => {
    const n = mesh.num_points() * components;
    const array = new draco.DracoFloat32Array();
    decoder.GetAttributeFloatForAllPoints(mesh, attr, array);
    const out = new Float32Array(n);

    for (let i = 0; i < n; i++) out[i] = array.GetValue(i);
    draco.destroy(array);

    return out;
  };

  const position = readFloats(
    decoder.GetAttribute(mesh, decoder.GetAttributeId(mesh, draco.POSITION)),
    3
  );

  // The feature index is the generic attribute tagged "feature-index"; its
  // metadata also lists the features' ids.
  let feature = null;
  let featureIds = null;
  const querier = new draco.MetadataQuerier();

  for (let i = 0; i < mesh.num_attributes(); i++) {
    const attr = decoder.GetAttribute(mesh, i);

    if (attr.attribute_type() !== draco.GENERIC) continue;
    const metadata = decoder.GetAttributeMetadata(mesh, i);

    if (!metadata.ptr) continue;

    if (
      querier.GetStringEntry(metadata, "i3s-attribute-type") !== "feature-index"
    )
      continue;
    feature = readFloats(attr, 1);
    const ids = new draco.DracoInt32Array();

    if (querier.GetIntEntryArray(metadata, "i3s-feature-ids", ids)) {
      featureIds = Array.from({ length: ids.size() }, (_, k) =>
        ids.GetValue(k)
      );
    }

    draco.destroy(ids);
  }

  draco.destroy(querier);

  const faces = mesh.num_faces();
  const index = new Uint32Array(faces * 3);
  const face = new draco.DracoInt32Array();

  for (let f = 0; f < faces; f++) {
    decoder.GetFaceFromMesh(mesh, f, face);
    index[f * 3] = face.GetValue(0);
    index[f * 3 + 1] = face.GetValue(1);
    index[f * 3 + 2] = face.GetValue(2);
  }

  draco.destroy(face);
  draco.destroy(mesh);
  draco.destroy(decoder);
  draco.destroy(buffer);

  return { position, feature, featureIds, index };
}

/**
 * The leaf's buildings, as triangle soups in NZTM easting, northing and
 * height. I3S positions are offsets from the node's centre, here in Web
 * Mercator metres.
 */
function leafBuildings(node, buf) {
  const { position, feature, featureIds, index } = decodeDraco(buf);
  const [cx, cy, cz] = node.obb.center;
  const world = new Float64Array(position.length);

  for (let i = 0; i < position.length; i += 3) {
    const [lat, lon] = fromWebMercator(cx + position[i], cy + position[i + 1]);
    const [e, n] = toNztm(lat, lon);
    world[i] = e;
    world[i + 1] = n;
    world[i + 2] = cz + position[i + 2];
  }

  const byFeature = new Map();

  for (let t = 0; t < index.length; t += 3) {
    const f = feature ? Math.round(feature[index[t]]) : 0;
    let soup = byFeature.get(f);

    if (!soup) byFeature.set(f, (soup = []));

    for (let k = 0; k < 3; k++) {
      const v = index[t + k] * 3;
      soup.push(world[v], world[v + 1], world[v + 2]);
    }
  }

  return [...byFeature].map(([f, soup]) => ({
    id: featureIds?.[f] ?? node.mesh.geometry.resource * 65536 + f,
    soup,
  }));
}

// --- Geometry ---

/** Merges vertices within 1 cm and drops degenerate triangles. */
function weld(soup) {
  const ids = new Map();
  const positions = [];
  const index = [];

  for (let i = 0; i < soup.length; i += 9) {
    const tri = [0, 1, 2].map((k) => {
      const [e, n, h] = soup.slice(i + k * 3, i + k * 3 + 3);
      const key = `${Math.round(e * 100)},${Math.round(n * 100)},${Math.round(h * 100)}`;
      let id = ids.get(key);

      if (id === undefined) {
        id = positions.length / 3;
        ids.set(key, id);
        positions.push(e, n, h);
      }

      return id;
    });

    if (tri[0] !== tri[1] && tri[1] !== tri[2] && tri[0] !== tri[2]) {
      index.push(...tri);
    }
  }

  return { positions: new Float64Array(positions), index };
}

/**
 * The roof less any piece of it (triangles joined by shared corners) lying
 * wholly within a crane's reach of its site, in plan. Null if none is.
 * (Its walls join a crane to the building; its roof doesn't.)
 */
function withoutCranes(positions, roof) {
  const near = (v) =>
    CRANES.some(
      ([[e, n], reach]) =>
        Math.hypot(positions[v * 3] - e, positions[v * 3 + 1] - n) < reach
    );

  if (!roof.some(near)) return null;

  const parent = new Map(roof.map((v) => [v, v]));

  const root = (v) => {
    while (parent.get(v) !== v) v = parent.get(v);

    return v;
  };

  for (let t = 0; t < roof.length; t += 3) {
    parent.set(root(roof[t]), root(roof[t + 1]));
    parent.set(root(roof[t + 2]), root(roof[t + 1]));
  }

  // A piece with any corner out of reach is the building's.
  const kept = new Set(roof.filter((v) => !near(v)).map(root));
  const out = [];

  for (let t = 0; t < roof.length; t += 3) {
    if (kept.has(root(roof[t]))) out.push(...roof.slice(t, t + 3));
  }

  return out;
}

/**
 * One building's roof (triangles facing up, wound counter-clockwise from
 * above) and stats, from its source triangles, less any crane in it.
 */
function prepareBuilding({ id, soup, lost = false }) {
  const { positions, index } = weld(soup);
  let base = Infinity;
  let top = -Infinity;

  for (let i = 2; i < positions.length; i += 3) {
    base = Math.min(base, positions[i]);
    top = Math.max(top, positions[i]);
  }

  const roof = [];
  let edited = lost;

  for (let t = 0; t < index.length; t += 3) {
    let [a, b, c] = [index[t], index[t + 1], index[t + 2]];
    const normal = triangleNormal(positions, a, b, c);
    const length = Math.hypot(...normal);

    if (length < 1e-6 || Math.abs(normal[2]) / length < ROOF_MIN_NZ) continue;

    const floor = [a, b, c].every(
      (v) => positions[v * 3 + 2] < base + FLOOR_TOLERANCE
    );

    if (floor) continue;

    // The former Wakefield Street footbridge and landing were part of
    // the Amora Hotel mesh. The hotel ends at the southern abutment.
    if (
      id === 8388632 &&
      [a, b, c].every((v) => {
        const e = positions[v * 3];
        const n = positions[v * 3 + 1];

        return e > 1748894 && e < 1748921 && n > 5427461 && n < 5427489;
      })
    ) {
      edited = true;
      continue;
    }

    // Both faces of Te Papa's glazed link would grow walls right down
    // through the lagoon. Keep the two wings and let waterfrontGeometry
    // supply the raised span between them (WCC roof and soffit bounds).
    if (
      id === 8585217 &&
      [a, b, c].every((v) => {
        const e = positions[v * 3];
        const n = positions[v * 3 + 1];

        return e > 1749239 && e < 1749250.2 && n > 5427534.4 && n < 5427547;
      })
    ) {
      edited = true;
      continue;
    }

    // The roof proxy uses both sides, including downward-facing soffits.
    if (normal[2] < 0) [b, c] = [c, b];
    roof.push(a, b, c);
  }

  // Without a crane, the building's as tall as its roof.
  const cut = withoutCranes(positions, roof);

  if (cut) {
    roof.splice(0, roof.length, ...cut);
    top = Math.max(...roof.map((v) => positions[v * 3 + 2]));
  }

  if (!roof.length) return null;

  // Simplify in a local frame, where Float32 keeps millimetres.
  const [e0, n0, h0] = positions;
  const local = new Float32Array(positions.length);

  for (let i = 0; i < positions.length; i += 3) {
    local[i] = positions[i] - e0;
    local[i + 1] = positions[i + 1] - n0;
    local[i + 2] = positions[i + 2] - h0;
  }

  // Centre of the roof's plan area.
  let ce = 0;
  let cn = 0;
  let total = 0;

  for (let t = 0; t < roof.length; t += 3) {
    const a =
      Math.abs(
        triangleNormal(positions, roof[t], roof[t + 1], roof[t + 2])[2]
      ) / 2;

    for (let k = 0; k < 3; k++) {
      ce += (positions[roof[t + k] * 3] * a) / 3;
      cn += (positions[roof[t + k] * 3 + 1] * a) / 3;
    }

    total += a;
  }

  if (total < 1e-3) return null;

  return {
    id,
    positions,
    local,
    roof: new Uint32Array(roof),
    area: total,
    base,
    top,
    centre: [ce / total, cn / total],
    sourceTriangles: index.length / 3,
    source:
      edited || cut || process.env.ROOF_DUMP ? null : Uint32Array.from(index),
  };
}

/**
 * Distant houses have a flat roof and four walls aligned with the roof.
 * Keep the regular simplifier for irregular plans, decks and
 * large buildings so their courtyards and underpasses stay open.
 */
function distantHouse(b, bottom) {
  const { positions: p, roof } = b;

  // Try the roof edges and keep the tightest enclosing rectangle.
  if (roof.length > 150) return null;

  let best = Infinity,
    corners;

  for (let i = 0; i < roof.length; i++) {
    const a = 3 * roof[i];
    const c = 3 * roof[i % 3 === 2 ? i - 2 : i + 1];

    const dx = p[c] - p[a],
      dy = p[c + 1] - p[a + 1];

    const length = Math.hypot(dx, dy);

    if (length < 1) continue;
    const ux = dx / length;
    const uy = dy / length;

    let left = Infinity,
      right = -Infinity,
      low = Infinity,
      high = -Infinity;

    for (const v of roof) {
      const x = p[3 * v],
        y = p[3 * v + 1];

      const u = x * ux + y * uy,
        w = y * ux - x * uy;

      left = Math.min(left, u);
      right = Math.max(right, u);
      low = Math.min(low, w);
      high = Math.max(high, w);
    }

    const area = (right - left) * (high - low);

    if (area >= best) continue;
    best = area;
    corners = [
      [left, low],
      [right, low],
      [right, high],
      [left, high],
    ].map(([u, w]) => [u * ux - w * uy, u * uy + w * ux]);
  }

  if (!corners || best > 1.45 * b.area) return null;
  const top = b.base + (b.top - b.base) * 0.9;

  const positions = [top, bottom].flatMap((h) =>
    corners.flatMap(([x, y]) => [x, y, h])
  );

  const triangles = [0, 1, 2, 0, 2, 3];

  for (let a = 0; a < 4; a++) {
    const c = (a + 1) % 4;
    triangles.push(a, c + 4, c, a, a + 4, c + 4);
  }

  return { positions, triangles, eaveTriangles: 0 };
}

/**
 * The building at one level of detail: simplified roof, plus walls from each
 * outline edge down to `bottom` (NZTM height). Where `deckAt(e, n, h)` gives
 * a height instead (over a highway's lanes), the wall stops there, and the
 * roof gets an underside that far down. With `eaves`, the walls stand in
 * under each sloping edge of the roof (see eaveOffsets). Returns positions
 * (e, n, h) and triangles wound counter-clockwise seen from outside.
 */
function lodMesh(
  building,
  lod,
  bottom,
  deckAt,
  eaves = false,
  awnings,
  keepRoof = false
) {
  const { positions } = building;

  const kept = keepRoof
    ? Array.from(awnings?.roof ?? building.roof)
    : simplifyRoof(building, lod, awnings);

  if (!kept.length) return null;

  // Renumber to the vertices in use.
  const remap = new Map();
  const out = [];

  const vertex = (v) => {
    let id = remap.get(v);

    if (id === undefined) {
      id = out.length / 3;
      remap.set(v, id);
      out.push(positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]);
    }

    return id;
  };

  const triangles = kept.map(vertex);

  // The simplifier occasionally folds a triangle over; walls are built
  // outward from each triangle's winding, so face them all up again.
  for (let t = 0; t < triangles.length; t += 3) {
    const [a, b, c] = triangles.slice(t, t + 3);

    if (triangleNormal(out, a, b, c)[2] < 0) {
      triangles[t + 1] = c;
      triangles[t + 2] = b;
    }
  }

  const roofCount = triangles.length;

  // Outline: edges used by one triangle. Walls face away from it.
  const edges = new Map();

  for (let t = 0; t < triangles.length; t += 3) {
    for (let k = 0; k < 3; k++) {
      const a = triangles[t + k];
      const b = triangles[t + ((k + 1) % 3)];
      const key = a < b ? a * 1e7 + b : b * 1e7 + a;
      const edge = edges.get(key);

      if (edge) edge.count++;
      else edges.set(key, { a, b, count: 1, t });
    }
  }

  const below = new Map();

  const foot = (v) => {
    let id = below.get(v);

    if (id === undefined) {
      id = out.length / 3;
      below.set(v, id);
      out.push(out[v * 3], out[v * 3 + 1], bottom);
    }

    return id;
  };

  let wallLength = 0;
  let decked = false;
  // Those the eaves add, over plain walls.
  let eaveTriangles = 0;

  const outline = [...edges.values()].filter(({ count }) => count === 1);

  const every = everyWall(building);

  for (const edge of outline) {
    edge.hidden = !every && hidden(out, triangles, roofCount, edge.a, edge.b);
  }

  const chimney =
    eaves && !deckAt && building.source
      ? chimneyFaces(building, outline, remap, lod.islandArea)
      : [];

  const gables = eaves && !deckAt ? findGables(out, outline) : [];

  const offsets =
    eaves && !deckAt ? eaveOffsets(out, triangles, roofCount, outline) : null;

  if (offsets)
    protectJoins(out, outline, offsets, gables, (x, y, z = -Infinity) =>
      roofAbove(out, triangles, roofCount, x, y, z)
    );

  if (offsets) keepFootprints(out, outline, offsets);
  const rakes = new Set();

  for (const { left, right, chord } of gables) {
    rakes.add(left);
    rakes.add(right);

    if (chord) rakes.add(chord);
  }

  // Under an eave: the fascia's foot, tucked in a little; the wall's top,
  // in under the soffit; and its foot.
  // Along pitching edges a plain bevel can disappear into the roof.
  // Continue a vertical fascia through each such corner and taper to
  // the ordinary bevel on the next level edge.
  const fascia = new Set();

  for (const { a, b, eave } of outline) {
    if (
      eave &&
      (!EAVES_BEVEL ||
        Math.abs(out[a * 3 + 2] - out[b * 3 + 2]) >
          0.24 *
            Math.hypot(
              out[a * 3] - out[b * 3],
              out[a * 3 + 1] - out[b * 3 + 1]
            ))
    ) {
      if (offsets.has(a)) fascia.add(a);

      if (offsets.has(b)) fascia.add(b);
    }
  }

  const fasciaFoot = new Map();
  const wallTop = new Map();
  const wallFoot = new Map();
  const planes = eaves && !deckAt && building.openings;
  const patterns = !deckAt && building.patterns;

  const tags =
    planes || patterns || awnings?.street || gables.length || chimney.length
      ? new Map()
      : null;

  // Collapsing a gable to one base can meet an existing edge exactly.
  // A second copy would fill the reveal when the close wall replaces it.
  const runs = gables.length ? new Set() : null;

  const wall = (a, b, wa, wb) => {
    if (runs) {
      const key = a * 1e7 + b;

      if (runs.has(key)) return;
      runs.add(key);
    }

    if (
      awnings?.street &&
      clearFootpath(out, triangles, tags, a, b, bottom, awnings)
    )
      return;

    if (
      (planes || patterns) &&
      (patterns ? towerWall : mappedWall)(
        out,
        triangles,
        tags,
        out.slice(a * 3, a * 3 + 3),
        out.slice(b * 3, b * 3 + 3),
        bottom,
        patterns || planes
      )
    )
      return;
    triangles.push(a, wb, b, a, wa, wb);
  };

  const at = (map, v, inset, height) => {
    let id = map.get(v);

    if (id === undefined) {
      id = out.length / 3;
      map.set(v, id);
      out.push(out[v * 3] + inset[0], out[v * 3 + 1] + inset[1], height);
    }

    return id;
  };

  for (const edge of outline) {
    const { a, b, hidden: inside, eave } = edge;

    if (inside) continue;
    const [ax, ay, ah] = out.slice(a * 3, a * 3 + 3);
    const [bx, by, bh] = out.slice(b * 3, b * 3 + 3);
    const length = Math.hypot(bx - ax, by - ay);

    wallLength += length;

    const ia = offsets?.get(a);
    const ib = offsets?.get(b);

    if (eave && (ia || ib)) {
      // Out from the corner, the opposite way to the wall.
      const flare = (inset) => {
        const size = Math.hypot(...inset);

        return size < 1e-6
          ? [0, 0]
          : inset.map((c) => (-c / size) * FASCIA_FLARE);
      };

      const [oa, ob] = [ia ?? [0, 0], ib ?? [0, 0]];

      const fa = fascia.has(a) ? at(fasciaFoot, a, flare(oa), ah - FASCIA) : a;
      const fb = fascia.has(b) ? at(fasciaFoot, b, flare(ob), bh - FASCIA) : b;
      const ta = at(wallTop, a, oa, ah - FASCIA);
      const tb = at(wallTop, b, ob, bh - FASCIA);
      const wa = at(wallFoot, a, oa, bottom);
      const wb = at(wallFoot, b, ob, bottom);

      // Fascia, facing out; soffit, facing down; wall, facing out.
      if (fb !== b) triangles.push(a, fb, b);

      if (fa !== a) triangles.push(a, fa, fb);
      triangles.push(fa, tb, fb, fa, ta, tb);

      if (!rakes.has(edge)) wall(ta, tb, wa, wb);
      eaveTriangles += 2 + Number(fa !== a) + Number(fb !== b);
      continue;
    }

    if (rakes.has(edge)) continue;

    // Along the edge in steps, each with its own foot: the ground's, or a
    // deck's over the lanes.
    const steps = deckAt ? Math.max(1, Math.ceil(length / WALL_STEP)) : 1;
    const along = [];

    for (let k = 0; k <= steps; k++) {
      const f = k / steps;

      const [x, y, h] = [
        ax + (bx - ax) * f,
        ay + (by - ay) * f,
        ah + (bh - ah) * f,
      ];

      along.push({ x, y, h, deck: deckAt?.(x, y, h) });
    }

    if (along.every(({ deck }) => deck === undefined)) {
      const wb = foot(b);
      wall(a, b, foot(a), wb);
      continue;
    }

    decked = true;
    let top = a;
    let under = out.length / 3;
    out.push(ax, ay, along[0].deck ?? bottom);

    for (let k = 1; k <= steps; k++) {
      const { x, y, h, deck } = along[k];
      let next = b;

      if (k < steps) {
        next = out.length / 3;
        out.push(x, y, h);
      }

      const nextUnder = out.length / 3;
      out.push(x, y, deck ?? bottom);
      triangles.push(top, nextUnder, next, top, under, nextUnder);
      top = next;
      under = nextUnder;
    }
  }

  // The deck's underside: the roof again, under itself and facing down.
  // Where the walls reach the ground, it's inside them, or in the ground.
  if (decked) {
    const first = out.length / 3;

    // The roof's vertices are numbered first.
    for (let v = 0; v < remap.size; v++) {
      out.push(out[v * 3], out[v * 3 + 1], out[v * 3 + 2] - DECK_DEPTH);
    }

    for (let t = 0; t < roofCount; t += 3) {
      const [i, j, k] = triangles.slice(t, t + 3);
      triangles.push(first + i, first + k, first + j);
    }
  }

  for (const { left, right, chord } of gables) {
    const a = wallTop.get(left.a) ?? left.a;
    const v = wallTop.get(left.b) ?? left.b;
    const b = wallTop.get(right.b) ?? right.b;

    if (!chord)
      wall(
        a,
        b,
        wallFoot.get(left.a) ?? foot(a),
        wallFoot.get(right.b) ?? foot(b)
      );
    gableFace(out, triangles, tags, a, v, b, !windowless(building));
  }

  // Separate blank vertices prevent a chimney from acquiring windows.
  if (chimney.length) {
    const blank = new Map();

    for (const v of chimney) {
      if (!blank.has(v)) {
        blank.set(v, out.length / 3);
        tags.set(out.length / 3, 1);
        out.push(positions[3 * v], positions[3 * v + 1], positions[3 * v + 2]);
      }

      triangles.push(blank.get(v));
    }
  }

  return { positions: out, triangles, wallLength, eaveTriangles, tags };
}

// Apply the same exceptions to the offline window study and the installed
// near meshes. A source shell already includes all its projecting slabs.
function nearMesh(b, lod, bottom, plain) {
  const recovery = recoveryFor(b);

  if (recovery === "shell") return sourceShell(b, bottom);
  const drawn = slabbedMesh(b, lod, bottom, plain, recovery);
  const { mesh, restored, walled } = withWalls(b, drawn, plain, bottom);
  b.restored = restored;
  b.walled = walled;

  return mesh;
}

/** The building with its verandahs' slabs taken off the roof and put back. */
function slabbedMesh(b, lod, bottom, plain, recovery) {
  const mesh =
    plain && !b.awnings && !recovery
      ? plain
      : lodMesh(
          b,
          lod,
          bottom,
          null,
          b.top - b.base < EAVE_MAX_HEIGHT,
          b.awnings,
          recovery === "roof"
        );

  if (!b.awnings) return mesh;
  const supportsFrom = (mesh?.triangles.length ?? 0) + b.awnings.detail.length;

  return { ...attachAwnings(mesh, b, bottom, true), supportsFrom };
}

/**
 * True when roof at least as high runs on all along the outside of outline
 * edge a-b, so a wall dropped from it would be inside the building. Roof
 * pieces meeting without sharing vertices leave a lot of these; separately
 * simplified, they also leave slivers of gap between them, which the walls
 * have to keep covering.
 */
function hidden(p, triangles, roofCount, a, b) {
  const [ax, ay, ah] = [p[a * 3], p[a * 3 + 1], p[a * 3 + 2]];
  const [bx, by, bh] = [p[b * 3], p[b * 3 + 1], p[b * 3 + 2]];
  const length = Math.hypot(bx - ax, by - ay);

  if (length < 1e-6) return true;
  // Just outside the edge: to its right, as the roof is wound
  // counter-clockwise from above.
  const nx = ((by - ay) / length) * HIDDEN_PROBE;
  const ny = (-(bx - ax) / length) * HIDDEN_PROBE;
  const probes = Math.max(3, Math.ceil(length / HIDDEN_SPACING));

  for (let s = 1; s <= probes; s++) {
    const f = s / (probes + 1);
    const x = ax + (bx - ax) * f + nx;
    const y = ay + (by - ay) * f + ny;

    if (!roofAbove(p, triangles, roofCount, x, y, ah + (bh - ah) * f)) {
      return false;
    }
  }

  return true;
}

/**
 * Where the walls stand in under the eaves. An outline edge has an eave
 * when its wall shows (not `hidden`), its roof slopes (a flat roof's edge is
 * a parapet, its wall flush), and the roof doesn't fall away inward from it,
 * where a soffit would come up through it. Each such edge's wall moves EAVE
 * in, less on short edges; each corner moves to where its two edges' walls
 * meet. Sets `eave` on the edges; returns each moved corner's offset,
 * [east, north].
 */
function eaveOffsets(p, triangles, roofCount, outline) {
  for (const edge of outline) {
    edge.eave = 0;

    if (edge.hidden) continue;
    const { a, b, t } = edge;
    const dx = p[b * 3] - p[a * 3];
    const dy = p[b * 3 + 1] - p[a * 3 + 1];
    const length = Math.hypot(dx, dy);

    if (length < EAVE_MIN_EDGE) continue;

    const [nx, ny, nz] = triangleNormal(
      p,
      triangles[t],
      triangles[t + 1],
      triangles[t + 2]
    );

    const size = Math.hypot(nx, ny, nz);

    if (nz <= 0 || nz / size > EAVE_FLAT) continue;
    const depth = Math.min(EAVE, length * EAVE_SHARE);
    // The roof's rise going in from the edge, over the eave's depth.
    const rise = ((-nx / nz) * -dy + (-ny / nz) * dx) / length;

    if (rise * depth < -FASCIA / 2) continue;
    edge.eave = depth;
  }

  const into = new Map();
  const from = new Map();

  for (const edge of outline) {
    into.set(edge.b, [...(into.get(edge.b) ?? []), edge]);
    from.set(edge.a, [...(from.get(edge.a) ?? []), edge]);
  }

  const offsets = new Map();

  for (const [v, ins] of into) {
    const outs = from.get(v);

    // Where outlines touch at a corner, it stays put.
    if (ins.length !== 1 || outs?.length !== 1) continue;
    const [e1] = ins;
    const [e2] = outs;

    if (!e1.eave && !e2.eave) continue;
    const n1 = inwardOf(p, e1);
    const n2 = inwardOf(p, e2);
    const det = n1[0] * n2[1] - n1[1] * n2[0];
    const most = Math.max(e1.eave, e2.eave);
    let offset;

    if (Math.abs(det) < 0.2) {
      // Nearly straight on (or doubling back, where it stays put).
      if (n1[0] * n2[0] + n1[1] * n2[1] < 0) continue;
      const mx = n1[0] + n2[0];
      const my = n1[1] + n2[1];
      const m = Math.hypot(mx, my);
      offset = [(mx / m) * most, (my / m) * most];
    } else {
      // Each wall its own depth in from its edge.
      offset = [
        (e1.eave * n2[1] - e2.eave * n1[1]) / det,
        (n1[0] * e2.eave - n2[0] * e1.eave) / det,
      ];
    }

    const size = Math.hypot(...offset);

    if (size > most * EAVE_MITRE) {
      offset = offset.map((c) => (c / size) * most * EAVE_MITRE);
    }

    // It has to stay under the roof.
    const x = p[v * 3] + offset[0];
    const y = p[v * 3 + 1] + offset[1];

    if (!roofAbove(p, triangles, roofCount, x, y, -Infinity)) continue;
    offsets.set(v, offset);
  }

  return offsets;
}

/** The unit normal into the roof from outline edge a→b. */
function inwardOf(p, { a, b }) {
  const dx = p[b * 3] - p[a * 3];
  const dy = p[b * 3 + 1] - p[a * 3 + 1];
  const length = Math.hypot(dx, dy) || 1;

  return [-dy / length, dx / length];
}

/**
 * Footprints with no council model over them, as buildings without a roof
 * yet: raiseFootprint gives them one once their ground is known.
 */
async function loadFootprints(modelled) {
  if (!existsSync(FOOTPRINTS)) {
    console.log("no footprints: run build_footprints.py for past the city");

    return [];
  }

  const cell = (e, n) =>
    `${Math.floor(e / MODELLED_CELL)},${Math.floor(n / MODELLED_CELL)}`;

  const covered = new Set();

  for (const b of modelled) {
    let [minE, minN, maxE, maxN] = [Infinity, Infinity, -Infinity, -Infinity];

    for (let i = 0; i < b.positions.length; i += 3) {
      minE = Math.min(minE, b.positions[i]);
      maxE = Math.max(maxE, b.positions[i]);
      minN = Math.min(minN, b.positions[i + 1]);
      maxN = Math.max(maxN, b.positions[i + 1]);
    }

    for (let e = minE; e < maxE + MODELLED_CELL; e += MODELLED_CELL) {
      for (let n = minN; n < maxN + MODELLED_CELL; n += MODELLED_CELL) {
        covered.add(cell(Math.min(e, maxE), Math.min(n, maxN)));
      }
    }
  }

  const { buildings } = JSON.parse(await readFile(FOOTPRINTS, "utf8"));
  const found = [];
  const mapped = buildings.length;

  // Their roofs, read from the lidar by fit_roofs.mjs; flat where it isn't
  // run, or found none.
  const { roofs } = existsSync(ROOFS)
    ? JSON.parse(await readFile(ROOFS, "utf8"))
    : { roofs: {} };

  if (!existsSync(ROOFS)) {
    console.log("no roofs: run fit_roofs.mjs for pitched footprints");
  }

  const all = [...buildings, ...BUILT];

  for (const [k, [id, height, flat, roof]] of all.entries()) {
    const ring = [];

    for (let i = 0; i < flat.length; i += 2) {
      ring.push(new Vector2(flat[i], flat[i + 1]));
    }

    // Centre and area of the outline, from its first corner. In whole NZTM
    // metres each product (~1e13) keeps only millimetres; times millions of
    // metres again, over a shed's few m², that put centres tens to hundreds
    // of metres off, and the ground sampled there stood the roof on a
    // pillar of wall.
    const [o] = ring;
    let area = 0;
    let ce = 0;
    let cn = 0;

    for (let i = 0; i < ring.length; i++) {
      const a = ring[i].clone().sub(o);
      const b = ring[(i + 1) % ring.length].clone().sub(o);
      const cross = a.x * b.y - b.x * a.y;
      area += cross / 2;
      ce += ((a.x + b.x) * cross) / 6;
      cn += ((a.y + b.y) * cross) / 6;
    }

    if (Math.abs(area) < 1) continue;
    const centre = [o.x + ce / area, o.y + cn / area];

    // What's been built since stands beside the models, not under them.
    if (k < mapped && covered.has(cell(...centre))) continue;

    found.push({
      id,
      ring,
      fitted:
        roof ?? roofs[`${id}@${Math.round(flat[0])},${Math.round(flat[1])}`],
      height,
      area: Math.abs(area),
      centre,
      footprint: true,
      suburban: true,
    });
  }

  console.log(
    `footprints: ${found.length - BUILT.length} of ${mapped} past the ` +
      `models, ${BUILT.length} built since`
  );

  return found;
}

/**
 * Whether a building centred there could be on the track: with 9 tenths of its
 * roof beside it, its middle's in the track's bounds and some way round.
 */
function nearTrack([e, n], track) {
  const reach = 200;

  return (
    track.some(([ae, , be]) => Math.min(ae, be) - reach < e) &&
    track.some(([ae, , be]) => Math.max(ae, be) + reach > e) &&
    track.some(([, an, , bn]) => Math.min(an, bn) - reach < n) &&
    track.some(([, an, , bn]) => Math.max(an, bn) + reach > n)
  );
}

/**
 * Whether `b` is the cable car's: nearly all its roof (by plan area, at
 * each triangle's centre) within ON_TRACK of the track, as segments in
 * NZTM.
 */
function onTrack(b, track) {
  const { positions: p, roof } = b;
  let on = 0;

  if (!nearTrack(b.centre, track)) return false;

  // Distance from (e, n) to the segment.
  const distance = (e, n, [ae, an, be, bn]) => {
    const de = be - ae;
    const dn = bn - an;
    const along = ((e - ae) * de + (n - an) * dn) / (de * de + dn * dn || 1);
    const u = Math.min(Math.max(along, 0), 1);

    return Math.hypot(e - ae - u * de, n - an - u * dn);
  };

  for (let t = 0; t < roof.length; t += 3) {
    const [a, c, d] = [roof[t], roof[t + 1], roof[t + 2]];
    const e = (p[a * 3] + p[c * 3] + p[d * 3]) / 3;
    const n = (p[a * 3 + 1] + p[c * 3 + 1] + p[d * 3 + 1]) / 3;

    if (track.some((segment) => distance(e, n, segment) < ON_TRACK)) {
      on += Math.abs(triangleNormal(p, a, c, d)[2]) / 2;
    }
  }

  return on >= ON_TRACK_SHARE * b.area;
}

/** Where the scene's lighthouses stand, NZTM. */
const LIGHTHOUSES = [BARING_HEAD, PENCARROW, PENCARROW_LOWER, POINT_HALSWELL];

/** Lighthouses are smaller than this, m²; a bigger building isn't one. */
const LIGHTHOUSE_AREA = 150;

/**
 * Whether `b` is a lighthouse the scene draws itself: small, with a roof
 * triangle over one's site.
 */
function lighthouse(b) {
  if (b.area > LIGHTHOUSE_AREA) return false;
  const { positions: p, roof } = b;

  // Which side of a-c the site is on, in plan.
  const side = (a, c, e, n) =>
    (p[c * 3] - p[a * 3]) * (n - p[a * 3 + 1]) -
    (p[c * 3 + 1] - p[a * 3 + 1]) * (e - p[a * 3]);

  return LIGHTHOUSES.some(([e, n]) => {
    for (let t = 0; t < roof.length; t += 3) {
      const [a, c, d] = [roof[t], roof[t + 1], roof[t + 2]];
      const sides = [side(a, c, e, n), side(c, d, e, n), side(d, a, e, n)];

      if (sides.every((s) => s >= 0) || sides.every((s) => s <= 0)) {
        return true;
      }
    }

    return false;
  });
}

/**
 * A model with all its roof within this far of a Transpower structure, in
 * plan, m, and at least `TOWER_HEIGHT` m tall, is the structure: the
 * council's towers are blocks centred within 2 m of grid.ts's sites, as
 * tall as the lidar measured them (18–49 m), the widest 249 m² of roof. A
 * tower's arms reach 8.5 m at most; a shed or switchyard kit beside one is
 * under 10 m tall.
 */
const TOWER_REACH = 12;
const TOWER_HEIGHT = 10;

/** Transpower's structures as [e, n], by the 100 m square they stand in. */
const TOWERS = new Map();

for (const [e, n] of STRUCTURES) {
  const key = `${Math.floor(e / 100)},${Math.floor(n / 100)}`;
  TOWERS.set(key, [...(TOWERS.get(key) ?? []), [e, n]]);
}

/**
 * Whether `b` is one of Transpower's towers (or a termination's gantry),
 * which the scene draws itself: tall, with every roof triangle's centre
 * within TOWER_REACH of the same structure.
 */
function pylon(b) {
  if (b.top - b.base < TOWER_HEIGHT) return false;
  const [ce, cn] = b.centre;
  const { positions: p, roof } = b;
  const near = [];

  for (let de = -1; de <= 1; de++) {
    for (let dn = -1; dn <= 1; dn++) {
      const key = `${Math.floor(ce / 100) + de},${Math.floor(cn / 100) + dn}`;
      near.push(...(TOWERS.get(key) ?? []));
    }
  }

  return near.some(([e, n]) => {
    for (let t = 0; t < roof.length; t += 3) {
      const [a, c, d] = [roof[t] * 3, roof[t + 1] * 3, roof[t + 2] * 3];
      const te = (p[a] + p[c] + p[d]) / 3;
      const tn = (p[a + 1] + p[c + 1] + p[d + 1]) / 3;

      if (Math.hypot(te - e, tn - n) >= TOWER_REACH) return false;
    }

    return true;
  });
}

/**
 * Queens Wharf's heritage cranes, which the scene draws itself, and how far
 * each reaches from its site in plan, m. The council modelled the luffing
 * crane into the shed beside it, as pieces of that shed's roof.
 */
const CRANES = [
  [LUFFING_CRANE, 9],
  [TRIPOD_CRANE, 9],
];

/** The cable car's track as segments [e0, n0, e1, n1], NZTM. */
async function loadCableCarTrack() {
  const { nodes, ways } = JSON.parse(await readFile(CABLE_CAR, "utf8"));
  const segments = [];

  for (const [, ...path] of ways) {
    for (let k = 0; k + 1 < path.length; k++) {
      const [a, b] = [path[k] * 3, path[k + 1] * 3];
      segments.push([nodes[a], nodes[a + 1], nodes[b], nodes[b + 1]]);
    }
  }

  return segments;
}

/** Squares the highways' segments are looked up by, m. */
const HIGHWAY_CELL = 100;

/**
 * The highways out of their tunnels, as segments { a, b, half }: each
 * end's [e, n, height] and half the road's width, by the HIGHWAY_CELL
 * square each starts in.
 */
async function loadHighways() {
  const roads = JSON.parse(await readFile(ROADS, "utf8"));
  const grid = new Map();

  for (const { points: p, spans } of Object.values(roads.carriageways)) {
    const count = p.length / 3;

    // Each span: [from, this way's lanes, the road's, flags, limit].
    spans.forEach(([from, , lanes, flags, limit], k) => {
      if (flags & roads.flags.tunnel) return;

      const to = Math.min(spans[k + 1]?.[0] ?? count, count - 1);
      const half = (lanes * (limit > 50 ? LANE : TOWN_LANE)) / 2;

      for (let i = from; i < to; i++) {
        const a = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
        const b = [p[i * 3 + 3], p[i * 3 + 4], p[i * 3 + 5]];

        const key = `${Math.floor(a[0] / HIGHWAY_CELL)},${Math.floor(a[1] / HIGHWAY_CELL)}`;

        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push({ a, b, half });
      }
    });
  }

  return grid;
}

/** The segments starting in e, n's square or those round it, kept by square. */
const squares = new WeakMap();

function segmentsRound(highways, e, n) {
  const ce = Math.floor(e / HIGHWAY_CELL);
  const cn = Math.floor(n / HIGHWAY_CELL);

  if (!squares.has(highways)) squares.set(highways, new Map());
  const known = squares.get(highways);
  const key = ce * 1e6 + cn;
  let round = known.get(key);

  if (!round) {
    round = [];

    for (let x = ce - 1; x <= ce + 1; x++)
      for (let y = cn - 1; y <= cn + 1; y++)
        round.push(...(highways.get(`${x},${y}`) ?? []));
    known.set(key, round);
  }

  return round;
}

/**
 * The highway lane nearest e, n: how far outside its lanes that is (m,
 * negative over them), and the road's height there.
 */
function nearestLane(highways, e, n) {
  let beside = Infinity;
  let road = 0;

  for (const s of segmentsRound(highways, e, n)) {
    const de = s.b[0] - s.a[0];
    const dn = s.b[1] - s.a[1];

    const along =
      ((e - s.a[0]) * de + (n - s.a[1]) * dn) / (de * de + dn * dn || 1);

    const u = Math.min(Math.max(along, 0), 1);
    const off = Math.hypot(e - s.a[0] - u * de, n - s.a[1] - u * dn);

    if (off - s.half < beside) {
      beside = off - s.half;
      road = s.a[2] + (s.b[2] - s.a[2]) * u;
    }
  }

  return { beside, road };
}

/** Overpass's answer to `query`, from `file` once it's been fetched. */
async function fetchOverpass(query, file) {
  if (existsSync(file)) return JSON.parse(await readFile(file, "utf8"));

  for (let attempt = 0; attempt < 4; attempt++) {
    for (const mirror of OVERPASS) {
      try {
        const response = await fetch(mirror, {
          method: "POST",
          headers: {
            "User-Agent": "scene builder",
            Accept: "application/json",
          },
          body: new URLSearchParams({ data: query }),
          signal: AbortSignal.timeout(300_000),
        });

        if (response.ok) {
          const answer = await response.json();
          await writeFile(file, JSON.stringify(answer));

          return answer;
        }

        console.log(`${mirror}: ${response.status}`);
      } catch (error) {
        console.log(`${mirror}: ${error.message}`);
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 15_000 * 2 ** attempt));
  }

  throw new Error("overpass: every mirror failed");
}

/**
 * OpenStreetMap's bridges, by every STREET_CELL square each reaches: a
 * way's segments { a, b, half }, and an outline { ring }. `onBridge` looks
 * in one.
 */
async function loadBridges() {
  const { elements } = await fetchOverpass(BRIDGES_QUERY, BRIDGES);
  const grid = new Map();
  const cell = (v) => Math.floor(v / STREET_CELL);

  const add = (west, south, east, north, item) => {
    for (let x = cell(west); x <= cell(east); x++) {
      for (let y = cell(south); y <= cell(north); y++) {
        const key = `${x},${y}`;

        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(item);
      }
    }
  };

  for (const { type, tags = {}, geometry, members = [] } of elements) {
    const lines =
      type === "relation"
        ? members.flatMap((member) =>
            member.geometry ? [member.geometry] : []
          )
        : [geometry ?? []];

    for (const line of lines) {
      const points = line.map(({ lat, lon }) => toNztm(lat, lon));

      if (points.length < 2) continue;

      if (tags.man_made === "bridge") {
        const es = points.map(([e]) => e);
        const ns = points.map(([, n]) => n);

        add(
          Math.min(...es),
          Math.min(...ns),
          Math.max(...es),
          Math.max(...ns),
          {
            ring: points,
          }
        );

        continue;
      }

      const half = tags.railway
        ? SPAN_HALF.rail
        : tags.highway === "service"
          ? SPAN_HALF.service
          : tags.highway in STREET_WIDTHS || tags.highway.endsWith("_link")
            ? SPAN_HALF.street
            : SPAN_HALF.path;

      for (let i = 0; i + 1 < points.length; i++) {
        const [a, b] = [points[i], points[i + 1]];

        add(
          Math.min(a[0], b[0]) - half,
          Math.min(a[1], b[1]) - half,
          Math.max(a[0], b[0]) + half,
          Math.max(a[1], b[1]) + half,
          { a, b, half }
        );
      }
    }
  }

  return grid;
}

/** Whether e, n is on one of OpenStreetMap's `bridges`. */
function onBridge(bridges, e, n) {
  const key = `${Math.floor(e / STREET_CELL)},${Math.floor(n / STREET_CELL)}`;

  return (bridges.get(key) ?? []).some(({ ring, a, b, half }) => {
    if (ring) {
      let inside = false;

      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ei, ni] = ring[i];
        const [ej, nj] = ring[j];

        if (ni > n !== nj > n && e < ((ej - ei) * (n - ni)) / (nj - ni) + ei) {
          inside = !inside;
        }
      }

      return inside;
    }

    const de = b[0] - a[0];
    const dn = b[1] - a[1];

    const along =
      ((e - a[0]) * de + (n - a[1]) * dn) / (de * de + dn * dn || 1);

    const u = Math.min(Math.max(along, 0), 1);

    return Math.hypot(e - a[0] - u * de, n - a[1] - u * dn) <= half;
  });
}

/**
 * How much of `b`'s roof is on OpenStreetMap's `bridges`, SPAN_ABOVE or
 * more over the ground: m² in plan.
 */
async function onBridges(b, bridges, groundHeight) {
  let on = 0;

  for (const [e, n, h, plan] of roofPoints(b)) {
    if (!onBridge(bridges, e, n)) continue;

    const ground = await groundHeight(e, n);

    if (ground !== undefined && h - ground >= SPAN_ABOVE) on += plan;
  }

  return on;
}

/**
 * The ground under `b`, as a function of e, n: heights every SPAN_GROUND m
 * across it, read once, since a wall's foot is found without waiting.
 */
async function groundUnder(b, groundHeight) {
  const p = b.positions;
  let [west, south, east, north] = [Infinity, Infinity, -Infinity, -Infinity];

  for (let i = 0; i < p.length; i += 3) {
    west = Math.min(west, p[i]);
    east = Math.max(east, p[i]);
    south = Math.min(south, p[i + 1]);
    north = Math.max(north, p[i + 1]);
  }

  const cols = Math.ceil((east - west) / SPAN_GROUND) + 2;
  const rows = Math.ceil((north - south) / SPAN_GROUND) + 2;
  const heights = new Float32Array(cols * rows);

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      heights[y * cols + x] =
        (await groundHeight(west + x * SPAN_GROUND, south + y * SPAN_GROUND)) ??
        b.ground;
    }
  }

  return (e, n) => {
    const fx = Math.min(Math.max((e - west) / SPAN_GROUND, 0), cols - 1.001);
    const fy = Math.min(Math.max((n - south) / SPAN_GROUND, 0), rows - 1.001);
    const [x, y] = [Math.floor(fx), Math.floor(fy)];
    const [u, v] = [fx - x, fy - y];
    const at = (dx, dy) => heights[(y + dy) * cols + x + dx];

    return (
      (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) +
      (at(0, 1) * (1 - u) + at(1, 1) * u) * v
    );
  };
}

/** OpenStreetMap's street `tags`, kerb to kerb, m. */
function streetWidth(tags) {
  const { highway } = tags;
  const width = parseFloat(tags.width);

  if (width >= 2 && width <= 40) return width;

  const lanes = parseInt(tags.lanes, 10);
  const trunk = highway === "motorway" || highway === "trunk";

  if (lanes >= 1 && lanes <= 8) return lanes * STREET_LANE + (trunk ? 2 : 1.5);

  if (highway.endsWith("_link")) return STREET_LINK;

  return STREET_WIDTHS[highway] * (tags.oneway === "yes" && !trunk ? 0.65 : 1);
}

/**
 * The streets on the ground (not in tunnels, nor on bridges; nor service
 * roads, which run into car parks and through buildings), as segments
 * { a, b, half, way } with each end's ground height and the way's id, by
 * every STREET_CELL square each reaches: `streetAt` looks in one.
 */
async function loadStreets(groundHeight) {
  const grid = new Map();

  if (!existsSync(STREETS)) {
    console.log("no streets cached: no decks over them (run the terrain step)");

    return grid;
  }

  const { elements } = JSON.parse(await readFile(STREETS, "utf8"));

  for (const { type, id, tags = {}, geometry = [] } of elements) {
    if (type !== "way" || geometry.length < 2) continue;

    if (!(tags.highway in STREET_WIDTHS) && !tags.highway?.endsWith("_link")) {
      continue;
    }

    // A street tagged as covered is still under what covers it: Jervois
    // Quay under the City to Sea bridge, Waterloo Quay under the stadium's
    // walkway.
    if ((tags.tunnel ?? "no") !== "no") continue;

    if ((tags.bridge ?? "no") !== "no") continue;

    if (tags.area === "yes" || tags.location === "underground") continue;

    const half = streetWidth(tags) / 2;
    // Allow for parking, pedestrian malls and divided carriageways. A
    // residential street needs less reach beyond the mapped carriageway.
    const frontage = half + (tags.highway === "residential" ? 6 : 14);
    const points = [];

    for (const { lat, lon } of geometry) {
      const [e, n] = toNztm(lat, lon);
      points.push([e, n, await groundHeight(e, n)]);
    }

    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]];

      if (a[2] === undefined || b[2] === undefined) continue;

      const cell = (v) => Math.floor(v / STREET_CELL);

      for (
        let x = cell(Math.min(a[0], b[0]) - half);
        x <= cell(Math.max(a[0], b[0]) + half);
        x++
      ) {
        for (
          let y = cell(Math.min(a[1], b[1]) - half);
          y <= cell(Math.max(a[1], b[1]) + half);
          y++
        ) {
          const key = `${x},${y}`;

          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push({ a, b, half, frontage, way: id });
        }
      }
    }
  }

  return grid;
}

// Test the neighbouring cells too. The deck index stops at the kerb.
// With no cached streets, use the slab and height evidence on its own.
function besideStreet(streets, e, n) {
  if (!streets.size) return true;

  const x = Math.floor(e / STREET_CELL),
    y = Math.floor(n / STREET_CELL);

  for (let i = x - 1; i <= x + 1; i++) {
    for (let j = y - 1; j <= y + 1; j++) {
      for (const { a, b, frontage } of streets.get(`${i},${j}`) ?? []) {
        const de = b[0] - a[0],
          dn = b[1] - a[1];

        const t =
          ((e - a[0]) * de + (n - a[1]) * dn) / (de * de + dn * dn || 1);

        const u = Math.min(1, Math.max(0, t));

        if (Math.hypot(e - a[0] - u * de, n - a[1] - u * dn) <= frontage)
          return true;
      }
    }
  }

  return false;
}

/**
 * The street e, n is over, kerb to kerb (the lowest, where streets cross):
 * its ground height `road`, its `way`, and `across`, where between the
 * kerbs that is, -1 at the left one and 1 at the right. Undefined off them.
 */
function streetAt(streets, e, n) {
  const key = `${Math.floor(e / STREET_CELL)},${Math.floor(n / STREET_CELL)}`;
  let found;

  for (const s of streets.get(key) ?? []) {
    const de = s.b[0] - s.a[0];
    const dn = s.b[1] - s.a[1];

    const along =
      ((e - s.a[0]) * de + (n - s.a[1]) * dn) / (de * de + dn * dn || 1);

    const u = Math.min(Math.max(along, 0), 1);
    const [oe, on] = [e - s.a[0] - u * de, n - s.a[1] - u * dn];
    const off = Math.hypot(oe, on);

    if (off > s.half) continue;

    const road = s.a[2] + (s.b[2] - s.a[2]) * u;

    if (!found || road < found.road) {
      const across = (Math.sign(dn * oe - de * on) * off) / s.half;
      found = { road, way: s.way, across };
    }
  }

  return found;
}

/**
 * Points spread over `b`'s roof, each [e, n, height, m² in plan it stands
 * for]: several to a triangle, since the council's roofs have triangles of
 * a thousand m², whose centres say little.
 */
function* roofPoints(b) {
  const { positions: p, roof } = b;

  for (let t = 0; t < roof.length; t += 3) {
    const [i, j, k] = [roof[t] * 3, roof[t + 1] * 3, roof[t + 2] * 3];

    const plan =
      Math.abs(triangleNormal(p, roof[t], roof[t + 1], roof[t + 2])[2]) / 2;

    const rows = Math.max(1, Math.min(12, Math.ceil(Math.sqrt(plan / 4))));
    const each = plan / ((rows * (rows + 1)) / 2);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < rows - r; c++) {
        const u = (r + 1 / 3) / rows;
        const v = (c + 1 / 3) / rows;
        const w = 1 - u - v;

        yield [
          p[i] * u + p[j] * v + p[k] * w,
          p[i + 1] * u + p[j + 1] * v + p[k + 1] * w,
          p[i + 2] * u + p[j + 2] * v + p[k + 2] * w + b.shift,
          each,
        ];
      }
    }
  }
}

/**
 * How much of `b`'s roof is over streets it reaches across, `DECK_CLEARANCE`
 * or more above them: m² in plan. Across is from `STREET_ACROSS` of the way
 * to one kerb to as far to the other: a house on a hillside, with its eaves
 * over a street that's mapped a few metres out, is over one side of it.
 */
function overStreets(b, streets) {
  const ways = new Map();

  for (const [e, n, h, plan] of roofPoints(b)) {
    const street = streetAt(streets, e, n);

    if (!street || h - street.road < DECK_CLEARANCE) continue;

    if (!ways.has(street.way))
      ways.set(street.way, { left: 0, right: 0, area: 0 });

    const way = ways.get(street.way);
    way.left = Math.min(way.left, street.across);
    way.right = Math.max(way.right, street.across);
    way.area += plan;
  }

  let over = 0;

  for (const { left, right, area } of ways.values()) {
    if (left <= -STREET_ACROSS && right >= STREET_ACROSS) over += area;
  }

  return over;
}

/**
 * The railway out of its tunnels (public/rail/network.json, so build the
 * trains step first): `under`, its track added to a copy of `highways`,
 * what decks clear; `bridges`, its bridges' spans, OSM's, abutment to
 * abutment at the deck's height.
 */
async function loadRail(highways) {
  const under = new Map([...highways].map(([key, list]) => [key, [...list]]));
  const bridges = new Map();

  if (!existsSync(RAIL)) {
    console.log("no rail network: decks are over the highways only");

    return { under, bridges };
  }

  const rail = JSON.parse(await readFile(RAIL, "utf8"));
  const node = (i) => rail.nodes.slice(i * 3, i * 3 + 3);

  const add = (grid, segment) => {
    const [e, n] = segment.a;
    const key = `${Math.floor(e / HIGHWAY_CELL)},${Math.floor(n / HIGHWAY_CELL)}`;

    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(segment);
  };

  for (const [flags, ...points] of rail.ways) {
    if (flags & rail.flags.tunnel) continue;

    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [node(points[i]), node(points[i + 1])];
      add(under, { a, b, half: TRACK_HALF });

      if (flags & rail.flags.bridge) add(bridges, { a, b, half: BRIDGE_HALF });
    }
  }

  return { under, bridges };
}

/**
 * How much of `b`'s roof is a highway's, m² in plan, each triangle by its
 * centre: `on`, over its lanes (or just beside them) and at its level;
 * `over`, over its lanes and above them.
 */
function onHighway(b, highways) {
  const { positions: p, roof } = b;
  let on = 0;
  let over = 0;

  for (let t = 0; t < roof.length; t += 3) {
    const [a, c, d] = [roof[t], roof[t + 1], roof[t + 2]];
    const e = (p[a * 3] + p[c * 3] + p[d * 3]) / 3;
    const n = (p[a * 3 + 1] + p[c * 3 + 1] + p[d * 3 + 1]) / 3;
    const h = (p[a * 3 + 2] + p[c * 3 + 2] + p[d * 3 + 2]) / 3 + b.shift;
    const { beside, road } = nearestLane(highways, e, n);
    const plan = Math.abs(triangleNormal(p, a, c, d)[2]) / 2;

    if (beside < BESIDE_LANES && Math.abs(h - road) < ROAD_LEVEL) on += plan;

    if (beside < 0 && h - road >= ROAD_LEVEL) over += plan;
  }

  return { on, over };
}

/** Whether `b` is a highway's own structure, or a gantry over one. */
function highwayStructure(b, highways) {
  // WCC models Pukeahu's park deck as a building. Extruding its perimeter
  // down to ground seals the Arras Tunnel portals. The terrain and tunnel
  // meshes already supply the surface and lining here.
  if (
    b.id === 7143431 &&
    Math.hypot(b.centre[0] - 1748802, b.centre[1] - 5426599) < 5
  )
    return true;

  const { on, over } = onHighway(b, highways);

  return (
    on >= HIGHWAY_ROOF ||
    (b.area < HIGHWAY_ROOF && over >= GANTRY_SHARE * b.area)
  );
}

/**
 * A footprint's flat roof, `height` above its ground, in the same form as
 * prepareBuilding's. Null when the outline won't triangulate.
 */
function raiseFootprint(b) {
  const pitched = b.fitted?.[0] && pitchedRoof(b);

  if (pitched) return pitched;
  const top = b.ground + b.height;
  // Triangulated from the first corner, for the same reason as the centre.
  const [o] = b.ring;

  const triangles = ShapeUtils.triangulateShape(
    b.ring.map((p) => p.clone().sub(o)),
    []
  );

  if (!triangles.length) return null;

  const positions = new Float64Array(b.ring.length * 3);

  b.ring.forEach(({ x, y }, i) => positions.set([x, y, top], i * 3));
  const roof = [];

  for (let [a, c, d] of triangles) {
    if (triangleNormal(positions, a, c, d)[2] < 0) [c, d] = [d, c];
    roof.push(a, c, d);
  }

  return withLocal(b, positions, roof, top);
}

/**
 * A footprint's roof as the lidar read it (fit_roofs.mjs, built by
 * ./roofs.mjs): a single pitch over the outline, or each wing of the plan
 * gabled or hipped, the wings' solids overlapping. Null if it can't be
 * built, for a flat one instead.
 */
function pitchedRoof(b) {
  const [o] = b.ring;
  const local = b.ring.map((p) => [p.x - o.x, p.y - o.y]);
  const [type, ...fit] = b.fitted;
  const soup = [];

  if (type === ROOF.skillion) {
    const [a, gx, gy] = fit;

    const triangles = ShapeUtils.triangulateShape(
      local.map(([x, y]) => new Vector2(x, y)),
      []
    );

    for (const triangle of triangles) {
      for (const k of triangle) {
        const [x, y] = local[k];
        soup.push(x, y, a + gx * x + gy * y);
      }
    }
  } else {
    const [eave, slope] = fit;
    const { wings } = wingsOf(local);

    if (!wings.length) return null;
    soup.push(...wingRoofs(wings, type, eave, slope));
  }

  if (!soup.length) return null;

  // Into NZTM, on the ground.
  for (let i = 0; i < soup.length; i += 3) {
    soup[i] += o.x;
    soup[i + 1] += o.y;
    soup[i + 2] += b.ground;
  }

  const { positions, index } = weld(soup);
  const roof = [];

  for (let t = 0; t < index.length; t += 3) {
    let [a, c, d] = index.slice(t, t + 3);

    if (triangleNormal(positions, a, c, d)[2] < 0) [c, d] = [d, c];
    roof.push(a, c, d);
  }

  if (!roof.length) return null;
  let top = -Infinity;

  for (let i = 2; i < positions.length; i += 3) {
    top = Math.max(top, positions[i]);
  }

  b.height = top - b.ground;

  return withLocal(b, positions, roof, top);
}

/** The building with its roof, and a local copy for the simplifier. */
function withLocal(b, positions, roof, top) {
  const [e0, n0, h0] = positions;
  const local = new Float32Array(positions.length);

  for (let i = 0; i < positions.length; i += 3) {
    local[i] = positions[i] - e0;
    local[i + 1] = positions[i + 1] - n0;
    local[i + 2] = positions[i + 2] - h0;
  }

  return Object.assign(b, {
    positions,
    local,
    roof: new Uint32Array(roof),
    base: b.ground,
    top,
  });
}

// --- Tiles ---

/** Deterministic 0..1 from an integer. */
function random(seed) {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * A building's key in the files made from photos of it: its source and id,
 * and its first corner, as the council's ids repeat from ward to ward.
 */
const keyOf = ({ footprint, id, positions: [e, n] }) =>
  `${footprint ? "f" : "w"}${id}@${Math.floor(e)},${Math.floor(n)}`;

// Rotation-independent plan width and area-weighted roof slope. The roof
// triangles already exist here, including fitted roofs outside the WCC mesh.
function residentialCode(b) {
  const height = b.top - b.base;

  if (height < 3.15 || height > 13 || b.area < 42 || b.area > 440) return 0;
  const { local: p, roof } = b;

  let pitch = 0,
    total = 0,
    longest = 0,
    dx = 1,
    dy = 0;

  for (let i = 0; i < roof.length; i += 3) {
    const [x, y, z] = triangleNormal(p, roof[i], roof[i + 1], roof[i + 2]);
    const weight = Math.abs(z);
    total += weight;
    pitch += weight * Math.atan2(Math.hypot(x, y), weight);

    for (let j = 0; j < 3; j++) {
      const a = roof[i + j] * 3,
        c = roof[i + ((j + 1) % 3)] * 3;

      const u = p[c] - p[a],
        v = p[c + 1] - p[a + 1];

      const length = Math.hypot(u, v);

      if (length > longest) {
        longest = length;
        dx = u / length;
        dy = v / length;
      }
    }
  }

  if (!total) return 0;

  let x0 = Infinity,
    x1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity,
    z0 = Infinity,
    z1 = -Infinity;

  for (const k of roof) {
    const x = p[k * 3] * dx + p[k * 3 + 1] * dy,
      y = p[k * 3 + 1] * dx - p[k * 3] * dy;

    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
    z0 = Math.min(z0, p[k * 3 + 2]);
    z1 = Math.max(z1, p[k * 3 + 2]);
  }

  const width = Math.min(
    x1 - x0,
    y1 - y0,
    (b.area / Math.max(x1 - x0, y1 - y0)) * 1.32
  );

  return houseCode(
    b.area,
    width,
    height,
    ((pitch / total) * 180) / Math.PI,
    z1 - z0,
    roof.length / 3,
    random(b.id + 8513)
  );
}

// Match the unsimplified source once, before any LOD changes the roof.
// IDs repeat in different wards. Use the same corner as dumpRoofs.
async function applyCharacter(buildings) {
  const optional = async (file) =>
    existsSync(file) ? JSON.parse(await readFile(file, "utf8")) : {};

  const cache = path.join(ROOT, ".cache/facades");
  const surveyed = await optional(CHARACTER);
  const estimates = await optional(path.join(cache, "roof_styles.json"));
  const openings = await optional(path.join(cache, "openings.json"));

  // Rebuilding with a cold cache should retain the measured skyline.
  const towers = JSON.parse(
    await readFile(new URL("./tower_patterns.json", import.meta.url), "utf8")
  );

  const types = new Map();
  let matched = 0;
  let inferred = 0;
  let downtown = 0;

  for (const b of buildings) {
    if (windowless(b)) continue;
    const key = keyOf(b);
    b.openings = openings[key];
    b.patterns = towers[key];

    if (b.patterns) downtown++;
    const record = surveyed[key];

    if (record) {
      b.character = surveyCode(record.Arch_style, record.Storeys);

      if (b.character) matched++;
    } else if (estimates[key]) {
      b.character = STYLE[estimates[key]];

      if (b.character) inferred++;
    } else if (!b.patterns) {
      b.character = residentialCode(b);

      if (b.character) {
        const type = b.character & 7;
        types.set(type, (types.get(type) ?? 0) + 1);
      }
    }
  }

  console.log(
    `character survey: ${matched} models, ${inferred} roof estimates`
  );

  console.log(
    "inferred house types",
    Object.fromEntries(types),
    "measured CBD buildings",
    downtown
  );

  return matched;
}

/**
 * Tones by keyOf (build_roof_tones.py, build_wall_tones.py), and every tone
 * there is by how common it is, for buildings the photos don't show.
 */
const tones = {
  roof: { found: {}, spread: [16] },
  wall: { found: {}, spread: [16] },
};

async function loadTones() {
  for (const [part, file] of [
    ["roof", ROOF_TONES],
    ["wall", WALL_TONES],
  ]) {
    if (!existsSync(file)) {
      console.log(`no ${part} tones: run build_${part}_tones.py for them`);
      continue;
    }

    const { tones: found, spread } = JSON.parse(await readFile(file, "utf8"));
    tones[part] = { found, spread };
    console.log(`${part} tones: ${Object.keys(found).length}`);
  }
}

/** Its tone, or one as likely as any other building's. */
function toneOf(part, building, chance) {
  const { found, spread } = tones[part];

  return (
    found[keyOf(building)] ??
    spread[Math.floor(random(building.id + chance) * spread.length)]
  );
}

/**
 * A building's seed for the client's shading (see the vertex format). The
 * street bake's obstacles.json names buildings by it: change one, and run the
 * shelters step.
 */
function seedOf(building) {
  return (
    Math.floor(random(building.id) * CHANCES) |
    (toneOf("wall", building, 4099) << WALL_TONE_SHIFT) |
    (toneOf("roof", building, 7919) << ROOF_TONE_SHIFT) |
    (windowless(building) ? WINDOWLESS_BIT : 0)
  );
}

/**
 * Every building's roof, for build_roof_tones.py to read the photos under:
 * little-endian, a u32 count, then for each a u8 source (1 a footprint, 0 a
 * council model), its id and first corner's easting and northing (f64 each),
 * its height (f32), a u32 count of roof triangles, and their corners less
 * that first corner, e n h, as f32.
 */
async function dumpRoofs(buildings, file) {
  const parts = [];
  const head = Buffer.alloc(4);
  head.writeUInt32LE(buildings.length);
  parts.push(head);

  for (const b of buildings) {
    const { positions: p, roof } = b;
    const [e0, n0, h0] = [p[0], p[1], p[2]];
    const record = Buffer.alloc(1 + 8 * 3 + 4 + 4 + roof.length * 12);
    let o = record.writeUInt8(b.footprint ? 1 : 0, 0);
    o = record.writeDoubleLE(b.id, o);
    o = record.writeDoubleLE(e0, o);
    o = record.writeDoubleLE(n0, o);
    o = record.writeFloatLE(b.top - b.base, o);
    o = record.writeUInt32LE(roof.length / 3, o);

    for (const v of roof) {
      o = record.writeFloatLE(p[v * 3] - e0, o);
      o = record.writeFloatLE(p[v * 3 + 1] - n0, o);
      o = record.writeFloatLE(p[v * 3 + 2] - h0, o);
    }

    parts.push(record);
  }

  await writeFile(file, Buffer.concat(parts));
  console.log(`roofs of ${buildings.length} buildings written to ${file}`);
}

const quantise = (value, { min, range }) =>
  Math.max(0, Math.min(65535, Math.round(((value - min) / range) * 65535)));

function percentile(sorted, p) {
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
}

async function main() {
  await MeshoptSimplifier.ready;
  await MeshoptEncoder.ready;
  await loadTones();

  const { manifest: terrain, groundHeight: dem } =
    await createGroundSampler(TERRAIN);

  // Wharves stand over water, where the bare-earth DEM is the seabed; the
  // ground they stand on, visibly, is sea level.
  const groundHeight = async (e, n) => {
    const height = await dem(e, n);

    return height === undefined ? undefined : Math.max(height, 0);
  };

  const { origin, rootSize } = terrain;
  const toWorld = (e, n) => [e - origin[0], -(n - origin[1])];

  // Load every building. Wards overlap a little at their edges, so a building
  // already seen (same spot, size and height) is skipped.
  let buildings = [];
  const seen = new Set();
  let duplicates = 0;
  let sourceTriangles = 0;

  for (const { name, suburban = false } of SERVICES) {
    const { layerUrl, dir, leaves } = await loadNodes(name);
    let count = 0;

    const files = await inBatches(leaves, 8, ({ mesh }) =>
      fetchCached(
        `${layerUrl}/nodes/${mesh.geometry.resource}/geometries/1`,
        path.join(dir, `geometry-${mesh.geometry.resource}.drc`)
      )
    );

    // In the layer's order, not as the files come in: windows are numbered by
    // where their building is in its tile, and their lights go by the number.
    for (const [k, node] of leaves.entries()) {
      for (const raw of leafBuildings(node, files[k])) {
        const soup = withoutLost(
          keyOf({ id: raw.id, positions: raw.soup }),
          raw.soup
        );

        const building = prepareBuilding({
          ...raw,
          soup,
          lost: soup !== raw.soup,
        });

        if (!building) continue;

        const key = [...building.centre, building.area, building.top]
          .map((v) => Math.round(v))
          .join(",");

        if (seen.has(key)) {
          duplicates++;
          continue;
        }

        seen.add(key);
        building.suburban = suburban;
        buildings.push(building);
        sourceTriangles += building.sourceTriangles;
        count++;
      }
    }

    console.log(`${name}: ${leaves.length} leaf nodes, ${count} buildings`);
  }

  console.log(
    `${buildings.length} buildings (${duplicates} duplicates skipped), ` +
      `${sourceTriangles} source triangles, ` +
      `${buildings.filter(windowless).length} windowless`
  );

  const audit = process.argv.includes("--audit-roofs");

  if (!audit) buildings.push(...(await loadFootprints(buildings)));

  // Ground under each: at the centre, and lowest under the roof's vertices.
  // The model's heights are on a datum of their own; compare its base with
  // the DEM where the model is lowest. Buildings off the terrain are dropped.
  const onTerrain = [];

  for (const b of buildings) {
    b.ground = await groundHeight(...b.centre);

    if (b.ground === undefined) continue;

    if (!b.footprint || raiseFootprint(b)) onTerrain.push(b);
  }

  if (onTerrain.length < buildings.length) {
    console.log(
      `${buildings.length - onTerrain.length} buildings off the terrain`
    );
  }

  buildings = onTerrain;
  const offsets = [];

  for (const b of buildings) {
    if (b.footprint) continue;
    let lowest = Infinity;
    let lowestAt = 0;

    for (let i = 0; i < b.positions.length; i += 3) {
      if (b.positions[i + 2] < lowest) {
        lowest = b.positions[i + 2];
        lowestAt = i;
      }
    }

    const dem = await groundHeight(
      b.positions[lowestAt],
      b.positions[lowestAt + 1]
    );

    b.baseOffset = dem === undefined ? undefined : b.base - dem;

    if (b.baseOffset !== undefined) offsets.push(b.baseOffset);
  }

  offsets.sort((a, b) => a - b);
  const datum = percentile(offsets, 0.5);
  console.log(
    `model base - DEM: p10 ${percentile(offsets, 0.1).toFixed(2)}, ` +
      `median ${datum.toFixed(2)}, p90 ${percentile(offsets, 0.9).toFixed(2)} m`
  );

  // Footprints are raised from the DEM already.
  for (const b of buildings) b.shift = b.footprint ? 0 : -datum;

  // Compare installed meshes with the council models before tile output
  // is touched. Only the random seed bits are needed to match a building.
  if (audit) {
    const { auditRoofs } = await import("./audit_roofs.mjs");
    await auditRoofs(
      buildings,
      seedOf,
      OUT_DIR,
      path.join(ROOT, ".cache/roof-audit"),
      process.env.ROOF_TILE
    );

    return;
  }

  // Then the cable car's are left out (not before: the datum stays the
  // same, and so does every other building).
  const track = await loadCableCarTrack();
  const beside = buildings.filter((b) => !onTrack(b, track));
  console.log(`${buildings.length - beside.length} on the cable car's track`);
  buildings = beside;

  // WCC captured the jump platform as a solid column and Whairepo's
  // footbridge as a single slab. waterfrontGeometry.ts replaces both.
  // Filter after computing the datum and matching footprints, as above.
  buildings = buildings.filter(
    ({ centre: [e, n], footprint }) =>
      footprint ||
      (Math.hypot(e - 1749085, n - 5427560) > 3 &&
        Math.hypot(e - 1749030, n - 5427732) > 10)
  );

  // The former Civic Administration and Municipal Office buildings
  // shared one WCC mesh. Keep the footprint match to prevent infill.
  buildings = buildings.filter(
    ({ id, centre: [e, n] }) =>
      !(id === 17694739 && Math.hypot(e - 1748780, n - 5427630) < 45)
  );

  // And the highways' own, the same way.
  const highways = await loadHighways();

  const off = buildings.filter(
    (b) => b.footprint || !highwayStructure(b, highways)
  );

  console.log(`${buildings.length - off.length} the highways' own structures`);
  buildings = off;

  // And the lighthouses, which the scene draws itself.
  const ashore = buildings.filter((b) => !lighthouse(b));
  console.log(`${buildings.length - ashore.length} lighthouses`);
  buildings = ashore;

  // And Transpower's towers, which the scene draws itself.
  const unpowered = buildings.filter((b) => !pylon(b));
  console.log(`${buildings.length - unpowered.length} power towers`);
  buildings = unpowered;

  // And what's been taken down since.
  const standing = buildings.filter((b) => !isGone(keyOf(b)));
  console.log(`${buildings.length - standing.length} taken down since`);
  buildings = standing;

  // Anything else over the lanes, or the railway's tracks, gets a deck
  // there, not walls.
  const { under, bridges } = await loadRail(highways);
  const streets = await loadStreets(groundHeight);
  const mapped = await loadBridges();
  let decked = 0;
  let streetBridges = 0;
  let spans = 0;

  for (const b of buildings) {
    let span = false;

    // Footprints are mapped buildings. Skip the council bridge checks.
    const street = b.footprint ? 0 : overStreets(b, streets);

    const overStreet = street >= STREET_ROOF && street >= STREET_SHARE * b.area;

    if (overStreet) streetBridges++;

    // And OpenStreetMap's bridges' own models, which are all deck.
    const mappedRoof = b.footprint
      ? 0
      : await onBridges(b, mapped, groundHeight);

    const groundAt =
      mappedRoof >= SPAN_ROOF &&
      mappedRoof >= SPAN_SHARE * b.area &&
      b.top - b.base <= SPAN_TALL
        ? await groundUnder(b, groundHeight)
        : undefined;

    if (groundAt) spans++;

    const deckAt = (e, n, h) => {
      const { beside, road } = nearestLane(under, e, n);

      if (beside < SHOULDER && h + b.shift - road >= DECK_CLEARANCE) {
        return h - DECK_DEPTH;
      }

      if (groundAt && h + b.shift - groundAt(e, n) >= SPAN_CLEARANCE) {
        return h - DECK_DEPTH;
      }

      if (overStreet) {
        const street = streetAt(streets, e, n);

        if (street && h + b.shift - street.road >= DECK_CLEARANCE) {
          return h - DECK_DEPTH;
        }
      }

      // A railway bridge's own model: its roof at the track's level.
      const bridge = nearestLane(bridges, e, n);

      if (
        bridge.beside < 0 &&
        Math.abs(h + b.shift - bridge.road) < ROAD_LEVEL
      ) {
        span = true;

        return h - DECK_DEPTH;
      }

      return undefined;
    };

    // Along the roof's edges: a bridge's corners can all be past the lanes.
    const { positions: p, roof } = b;
    let over = false;

    for (let t = 0; t < roof.length && !over; t++) {
      const a = roof[t] * 3;
      const c = roof[t % 3 === 2 ? t - 2 : t + 1] * 3;
      const steps = Math.ceil(Math.hypot(p[c] - p[a], p[c + 1] - p[a + 1]) / 2);

      for (let k = 0; k <= steps && !over; k++) {
        const f = k / Math.max(steps, 1);
        const at = (o) => p[a + o] + (p[c + o] - p[a + o]) * f;
        over = deckAt(at(0), at(1), at(2)) !== undefined;
      }
    }

    if (!over) continue;
    b.deckAt = deckAt;
    b.bridge =
      span ||
      overStreet ||
      Boolean(groundAt) ||
      onHighway(b, under).over >= BRIDGE_SHARE * b.area;

    decked++;
  }

  console.log(
    `${decked} over the lanes, tracks or streets, ` +
      `${buildings.filter((b) => b.bridge).length} of them bridges, ` +
      `${streetBridges} over streets, ${spans} mapped as bridges`
  );

  if (process.env.ROOF_DUMP) {
    await dumpRoofs(buildings, process.env.ROOF_DUMP);

    return;
  }

  const matched = await applyCharacter(buildings);

  async function wallBottom(b) {
    const { shift } = b;

    const lowestGround = Math.min(
      b.ground,
      ...(
        await Promise.all(
          [...Array(Math.min(b.positions.length / 3, 64)).keys()].map((k) => {
            const v = Math.floor((k * b.positions.length) / 3 / 64) * 3;

            return groundHeight(b.positions[v], b.positions[v + 1]);
          })
        )
      ).filter((h) => h !== undefined)
    );

    return (
      Math.min(
        b.base + shift,
        b.ground + (lowestGround - b.ground) * MAX_VERTICAL_SCALE
      ) -
      WALL_SINK -
      shift
    );
  }

  const neighboursOf = createNeighbours(buildings);

  // The offline window study only reads the finished near meshes. Exit
  // before touching the installed tiles or their manifest.
  if (process.argv.includes("--window-study")) {
    const { captureWalls } = await import("./window_study.mjs");
    await captureWalls(
      buildings,
      streets,
      STREET_CELL,
      seedOf,
      async (b) => {
        // Collect the wall before any previous detector trial cuts panels.
        const body = { ...b, openings: undefined, windowless: windowless(b) };

        return closeMesh(body, await wallBottom(b), neighboursOf(b));
      },
      groundHeight
    );

    return;
  }

  // Which finished near meshes stand open underneath, for review. This
  // stops before the installed tiles too.
  if (process.argv.includes("--audit-walls")) {
    const { auditWalls } = await import("./audit_walls.mjs");
    const near = LODS.find((lod) => lod.level === 7);
    await auditWalls(
      buildings,
      async (b) => {
        const bottom = await wallBottom(b);
        const eaves = b.top - b.base < EAVE_MAX_HEIGHT;

        const mesh = b.deckAt
          ? lodMesh(b, near, bottom, b.deckAt, eaves)
          : closeMesh(b, bottom, neighboursOf(b));

        return { mesh, bottom };
      },
      path.join(ROOT, ".cache/wall-audit"),
      groundHeight
    );

    return;
  }

  // Everything the close mesh is made from, for working on it without a bake.
  if (process.env.SHELL_DUMP) {
    const { dumpShells } = await import("./shell_dump.mjs");
    await dumpShells(buildings, process.env.SHELL_DUMP, async (b) => {
      const awnings =
        b.source && !b.deckAt
          ? await extractAwnings(b, groundHeight, (x, y) =>
              besideStreet(streets, x, y)
            )
          : undefined;

      return { bottom: await wallBottom(b), awnings, seed: seedOf(b) };
    });

    return;
  }

  await rm(OUT_DIR, { recursive: true, force: true });
  const manifestLevels = [];
  let totalBytes = 0;

  // Finest first: it decides which buildings exist at all, and their walls
  // size the coarser levels' lights.
  const finest = Math.max(...LODS.map((lod) => lod.level));
  const close = LODS.find((l) => l.level === finest);

  const closed = buildings.filter((b) => !b.deckAt);

  const drawn = await closeMeshes(
    (async function* () {
      for (const b of closed) {
        const { positions, source, roof, area, top, base, patterns } = b;
        const { openings } = b;

        yield [
          {
            positions,
            source,
            roof,
            area,
            top,
            base,
            patterns,
            openings,
            windowless: windowless(b),
          },
          await wallBottom(b),
          neighboursOf(b),
        ];
      }
    })()
  );

  const closeMeshOf = new Map(closed.map((b, i) => [b, drawn[i]]));

  for (const lod of [...LODS].sort((a, b) => b.level - a.level)) {
    const size = rootSize / 2 ** lod.level;
    const tiles = new Map();
    let triangles = 0;
    let eaveTriangles = 0;
    let fittedTriangles = 0;
    let canopies = 0;
    let kept = 0;
    let lights = 0;

    const tileFor = (b) => {
      const [cx, cz] = toWorld(...b.centre);
      const tx = Math.floor((cx + rootSize / 2) / size);
      const ty = Math.floor((cz + rootSize / 2) / size);
      const key = `${tx}/${ty}`;
      let tile = tiles.get(key);

      if (!tile) {
        tiles.set(key, (tile = { x: tx, y: ty, parts: [], lights: [] }));
      }

      return tile;
    };

    for (const b of buildings) {
      if (lod.level !== finest && !b.wall) continue;

      const light = () => {
        if (lod.level === finest || b.bridge) return;
        const left = buildingLights(b, b.shift, false, toWorld);
        tileFor(b).lights.push(...left);
        lights += left.length;
      };

      const near = lod.level === finest;
      // One that lost its walls to the slab has them back up close, and is
      // drawn from its roof here.
      const veranda = lod.level === 6 && b.awnings?.street && !b.walled;

      if (!veranda && b.area < (b.suburban ? lod.suburbMinArea : lod.minArea)) {
        light();
        continue;
      }

      const { shift } = b;

      const bottom = await wallBottom(b);

      const house =
        lod.level === 6 &&
        !veranda &&
        b.suburban &&
        b.area < 600 &&
        !b.deckAt &&
        !b.bridge;

      const eaves = near && b.top - b.base < EAVE_MAX_HEIGHT;

      // Use the same roof outline above a street canopy at both levels.
      // The ordinary medium house box would fill the entire pavement.
      let mesh =
        (house ? distantHouse(b, bottom) : null) ??
        lodMesh(
          b,
          veranda ? close : lod,
          bottom,
          b.deckAt,
          eaves,
          veranda ? b.awnings : undefined
        );

      if (near && mesh) {
        // Preserve the original eligibility and wall area used by distant lights.
        b.wall = mesh.wallLength * (b.top - b.base);

        // The middle level still needs to know its verandahs.
        if (b.source && !b.deckAt) {
          b.awnings = await extractAwnings(b, groundHeight, (x, y) =>
            besideStreet(streets, x, y)
          );

          if (b.awnings) nearMesh(b, lod, bottom, mesh);

          if (b.awnings?.street) canopies++;
        }
      }

      if (near) mesh = closeMeshOf.get(b) ?? mesh;

      if (veranda) {
        mesh = attachAwnings(mesh, b, bottom, false);
        canopies++;
      }

      if (!mesh) {
        light();
        continue;
      }

      kept++;

      tileFor(b).parts.push({ building: b, mesh, shift });
      triangles += mesh.triangles.length / 3;
      eaveTriangles += mesh.eaveTriangles;

      if (b.fitted) fittedTriangles += mesh.triangles.length / 3;

      // Blank walls keep their lamps, which the material draws at any range.
      if (!windowless(b)) {
        const drawn = buildingLights(b, shift, true, toWorld);
        tileFor(b).lights.push(...drawn);
        lights += drawn.length;
      }
    }

    const entries = [];

    for (const tile of tiles.values()) {
      const entry = await writeTile(
        lod.level,
        tile,
        toWorld,
        groundHeight,
        streets
      );

      entries.push(entry.manifest);
      totalBytes += entry.bytes + entry.windowBytes;
    }

    entries.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    manifestLevels.push({
      level: lod.level,
      error: lod.error,
      // [x, y, minX, minZ, maxX, maxZ, minGround, maxGround, maxRel,
      // triangles, bytes, lights, windowWall, hash, optional windows hash]
      tiles: entries,
    });
    const bytes = entries.reduce((sum, t) => sum + t[10], 0);
    console.log(
      `level ${lod.level}: ${kept} buildings, ${canopies} canopies, ${triangles} triangles ` +
        `(${eaveTriangles} more for eaves, ${fittedTriangles} in pitched ` +
        `footprints), ` +
        `${lights} lights, ${entries.length} tiles, ` +
        `${(bytes / 1e6).toFixed(2)} MB`
    );
  }

  manifestLevels.sort((a, b) => a.level - b.level);

  await writeFile(
    path.join(OUT_DIR, "manifest.json"),
    JSON.stringify({
      attribution:
        "3D buildings © Wellington City Council and AAM Ltd, CC BY 4.0; " +
        (matched
          ? "Pre-1930s Character Contribution survey, Wellington City Council and Boffa Miskell; "
          : "") +
        "footprints © OpenStreetMap contributors and Toitū Te Whenua LINZ, NZ Building Outlines and LiDAR (CC BY 4.0)",
      origin,
      rootSize,
      encoding: ENCODING,
      levels: manifestLevels,
    })
  );
  console.log(`total ${(totalBytes / 1e6).toFixed(2)} MB`);
}

/**
 * The window file can't name a corner past 65,535: in a tile with more, those
 * it names come first.
 */
function nameFirst(openings, remap, indices, count) {
  const named = new Uint8Array(count);

  for (const { corners } of openings)
    for (const v of corners) named[remap[v]] = 1;

  const order = [...named.keys()].sort((a, b) => named[b] - named[a] || a - b);
  const now = new Uint32Array(count);

  for (const [i, v] of order.entries()) now[v] = i;

  for (let k = 0; k < remap.length; k++)
    if (remap[k] !== 0xffffffff) remap[k] = now[remap[k]];

  for (let k = 0; k < indices.length; k++) indices[k] = now[indices[k]];
}

/** Encodes one tile's buildings and writes it; returns its manifest entry. */
async function writeTile(
  level,
  { x, y, parts, lights },
  toWorld,
  groundHeight,
  streets
) {
  // World positions first, for the tile's bounds.
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  let minGround = Infinity;
  let maxGround = -Infinity;
  let maxRel = -Infinity;

  const placed = parts.map(({ building, mesh, shift }) => {
    const world = [];

    for (let i = 0; i < mesh.positions.length; i += 3) {
      const [wx, wz] = toWorld(mesh.positions[i], mesh.positions[i + 1]);
      world.push(wx, wz);
      minX = Math.min(minX, wx);
      maxX = Math.max(maxX, wx);
      minZ = Math.min(minZ, wz);
      maxZ = Math.max(maxZ, wz);
    }

    minGround = Math.min(minGround, building.ground);
    maxGround = Math.max(maxGround, building.ground);

    return { building, mesh, shift, world };
  });

  for (const { building, world, top } of lights) {
    minX = Math.min(minX, world[0]);
    maxX = Math.max(maxX, world[0]);
    minZ = Math.min(minZ, world[1]);
    maxZ = Math.max(maxZ, world[1]);
    minGround = Math.min(minGround, building.ground);
    maxGround = Math.max(maxGround, building.ground);
    maxRel = Math.max(maxRel, top);
  }

  const vertexCount = parts.reduce(
    (s, p) => s + p.mesh.positions.length / 3,
    0
  );

  const vertices = new Uint16Array(vertexCount * 6);

  const indices = new Uint32Array(
    parts.reduce((s, p) => s + p.mesh.triangles.length, 0)
  );

  const spanX = Math.max(maxX - minX, 1e-3);
  const spanZ = Math.max(maxZ - minZ, 1e-3);
  let v = 0;
  let i = 0;

  const openings = [];

  for (const { building, mesh, shift, world } of placed) {
    const first = v;
    const seed = seedOf(building);
    const ground = quantise(building.ground, ENCODING.ground);
    const deltas = new Map();

    for (let k = 0; k < mesh.positions.length / 3; k++) {
      const e = mesh.positions[k * 3];
      const n = mesh.positions[k * 3 + 1];
      const rel = mesh.positions[k * 3 + 2] + shift - building.ground;
      maxRel = Math.max(maxRel, rel);
      // Walls share their top's spot: sample once per position.
      const spot = `${e},${n}`;

      if (!deltas.has(spot)) {
        const dem = await groundHeight(e, n);
        deltas.set(spot, (dem ?? building.ground) - building.ground);
      }

      const o = v * 6;
      vertices[o] = Math.round(((world[k * 2] - minX) / spanX) * 65535);
      vertices[o + 1] = Math.round(((world[k * 2 + 1] - minZ) / spanZ) * 65535);
      vertices[o + 2] = quantise(rel, ENCODING.rel);

      // The bake keeps every fourth step of height. Down to one of those, both
      // of a wall's feet stay level with each other.
      if (mesh.feet?.has(k)) vertices[o + 2] &= ~3;

      // At Wellington elevations (<769 m), the upper three bits are free.
      if (ground >= 8192) throw new Error("Building ground exceeds BLD3 range");
      const tag = mesh.tags?.get(k) ?? 0;

      // Repeated towers keep 11 bits per axis. Their wall-only vertices
      // borrow the roof tone bits and the windowless bit for the high six.
      if (tag.coord !== undefined) {
        vertices[o + 3] = tag.coord & 65535;
        vertices[o + 4] = ground | 8192 | (tag.kind << 14);
        vertices[o + 5] = (seed & 1023) | ((tag.coord >>> 16) << 10);
        v++;
        continue;
      }

      const trim = tag === TRIM || tag === TRIM_END;
      const mode = tag === 1 || trim ? 1 : tag >>> 16;
      vertices[o + 3] =
        mode >= 2 ? tag & 65535 : quantise(deltas.get(spot), ENCODING.rel);

      if (trim)
        vertices[o + 3] =
          TRIM_BIT |
          (tag === TRIM_END ? TRIM_END_BIT : 0) |
          Math.min(vertices[o + 3], TRIM_END_BIT - 16);
      vertices[o + 4] = ground | (mode << 14);
      vertices[o + 5] = seed;
      v++;
    }

    if (
      level === 7 &&
      !building.deckAt &&
      !building.patterns &&
      !windowless(building) &&
      building.area >= 30 &&
      building.top - building.base < EAVE_MAX_HEIGHT
    ) {
      for (const row of windowRows(
        mesh,
        building,
        seed,
        first,
        deltas,
        streets,
        STREET_CELL
      ))
        openings.push(row);
    }

    for (const t of mesh.triangles) indices[i++] = first + t;
  }

  // West to east, then north to south, so neighbours compress together.
  const lit = [...lights].sort(
    (a, b) => a.world[1] - b.world[1] || a.world[0] - b.world[0]
  );

  const lightData = new Uint16Array(lit.length * 8);
  lit.forEach(({ building, world, height, wall, top, drawn }, k) => {
    lightData.set(
      [
        Math.round(((world[0] - minX) / spanX) * 65535),
        Math.round(((world[1] - minZ) / spanZ) * 65535),
        quantise(building.ground, ENCODING.ground),
        quantise(height, ENCODING.rel),
        seedOf(building),
        Math.min(Math.round(wall), 65535),
        quantise(top, ENCODING.rel),
        drawn ? 1 | ((building.character ?? 0) << 1) : 0,
      ],
      k * 8
    );
  });

  const encodedLights = lit.length
    ? MeshoptEncoder.encodeVertexBuffer(
        new Uint8Array(lightData.buffer),
        lit.length,
        LIGHT_BYTES
      )
    : new Uint8Array(0);

  // Windowed wall under the tile, for the glow it puts into the sky.
  const windowWall = [
    ...new Set([...parts, ...lights].map(({ building }) => building)),
  ].reduce((sum, b) => sum + (windowless(b) ? 0 : b.wall), 0);

  // Reorder for the GPU's vertex cache and for compression. A coarse tile
  // can be all lights.
  const [remap, unique] = indices.length
    ? MeshoptEncoder.reorderMesh(indices, true, true)
    : [new Uint32Array(0), 0];

  if (unique > 65536) nameFirst(openings, remap, indices, unique);

  const reordered = new Uint16Array(unique * 6);

  for (let k = 0; k < vertexCount; k++) {
    if (remap[k] === 0xffffffff) continue;
    reordered.set(vertices.subarray(k * 6, k * 6 + 6), remap[k] * 6);
  }

  const indexSize = unique > 65535 ? 4 : 2;

  const indexData = indexSize === 4 ? indices : Uint16Array.from(indices);

  const encodedVertices = unique
    ? MeshoptEncoder.encodeVertexBuffer(
        new Uint8Array(reordered.buffer),
        unique,
        12
      )
    : new Uint8Array(0);

  const encodedIndices = indices.length
    ? MeshoptEncoder.encodeIndexBuffer(
        new Uint8Array(indexData.buffer),
        indices.length,
        indexSize
      )
    : new Uint8Array(0);

  const header = new Uint32Array([
    0x33444c42, // "BLD3"
    unique,
    indices.length,
    indexSize,
    encodedVertices.length,
    encodedIndices.length,
    lit.length,
    encodedLights.length,
  ]);

  const padded = (bytes) => [
    Buffer.from(bytes),
    Buffer.alloc((4 - (bytes.length % 4)) % 4),
  ];

  const file = Buffer.concat([
    Buffer.from(header.buffer),
    ...padded(encodedVertices),
    ...padded(encodedIndices),
    ...padded(encodedLights),
  ]);

  const dir = path.join(OUT_DIR, String(level), String(x));
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, `${y}.bin`), file);

  const fingerprint = (bytes) =>
    createHash("sha1").update(bytes).digest().readUInt32BE();

  const hash = fingerprint(file);
  const windows = encodeWindows(openings, remap, hash);

  if (windows) await writeFile(path.join(dir, y + ".win"), windows);

  const round = (value) => Math.round(value * 100) / 100;

  return {
    bytes: file.length,
    windowBytes: windows?.length ?? 0,
    manifest: [
      x,
      y,
      round(minX),
      round(minZ),
      round(maxX),
      round(maxZ),
      round(minGround),
      round(maxGround),
      round(maxRel),
      indices.length / 3,
      file.length,
      lit.length,
      Math.round(windowWall),
      // The file's own hash, for its URL: a rebuild can change what's in a
      // tile and not how big it is (a seed's bits).
      hash,
      ...(windows ? [fingerprint(windows)] : []),
    ],
  };
}

await main();
