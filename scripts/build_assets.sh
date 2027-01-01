#!/usr/bin/env bash
# Rebuilds every generated asset for the homepage scene, in dependency order.
#
#   scripts/build_assets.sh              everything
#   scripts/build_assets.sh buses trains just those steps (still in order)
#   npm run build:assets -- buses        the same, through npm
#
# Steps:
#   terrain    public/terrain: height tiles, water, shore (LINZ DEM + OSM)
#              Terrain, landcover, trees and footprints each first match
#              LINZ NZ Building Outlines against OSM (cached in .cache/buildings).
#   streets    public/roads/streets from the terrain step’s cached OSM roads,
#              building decks, rail network and cached lidar. Streets are as wide as
#              scripts/traffic/street-widths.json has them, where the photos
#              showed: the wellington step measures those, so if it changes
#              them run this again, and wellington after it. Refreshes road
#              clearance in the terrain and tree manifests. Run after those builds.
#   wellington WCC seals, kerbs, footpaths and shelters after the standard street,
#              building, tree, lamp, parking and terrain builds. For the whole
#              region, off LINZ's aerial photos and parcels (scripts/gardens;
#              the first run fetches 6 GB of photos): the other cities' kerbs
#              and footpaths, and every home's driveway, front path, patio
#              and front wall. The photo reading takes an hour or two: when
#              only the seal or its lines have changed, run
#              scripts/traffic/wellington/build.py --reuse-photos instead.
#              After it, or the streets, traffic, trains or buildings step,
#              whatever's placed from a survey is checked against the roads,
#              tracks and buildings as drawn: the council's models of roads
#              and rail bridges are left out (scripts/placement/structures.ts),
#              trees get the room there is for them (scripts/trees/fit.ts),
#              and fences are kept off the roads (scripts/details/kerbside.ts)
#   gardens    public/trees/gardens: what's planted in garden beds, hedges and
#              borders, from the same photos. Keeps clear of the drawn streets,
#              drives and walls and of the bush floor, so the wellington and
#              trees steps run it again. Its impostors are in the impostors step.
#   shelters   refresh WCC bus shelters and matching building exclusions
#              using the most recent Wellington street bake
#   lamps      public/roads/lamps.bin: mapped street lamps with infill on
#              built-up streets (requires streets and footprints, ogr2ogr
#              and .cache/traffic/new-zealand.osm.pbf as in controls.mjs)
#   parking    public/roads/parking.bin from driveways, parking aisles and
#              house frontages. Uses the same extract, trees, lamps and fences.
#   traffic    public/roads/roads.json (OSM + NZTA), its bridge decks then
#              lifted to the lidar's heights. The trees step clears the
#              canopy the lidar made of the decks, and the buildings step
#              leaves out the council's models of them: when a bridge
#              changes, run trees, landcover and buildings again
#   trees      public/trees: lidar-found trees, and scrub.png, the scrub
#              cover used by the grazing map (uses terrain's caches,
#              footprints, 1m roof lidar and LINZ aerial photos for gardens;
#              clears the highways' lanes and the railway's bridges, so
#              reads roads.json and the trains step's network.json); then
#              each tree's kind, from the land cover (LCDB) and
#              OpenStreetMap's named trees (build_species.py). The few in
#              scripts/trees/traced.json are by hand, and go in as the pages
#              are packed, in place of the survey's. From Tawa south, the
#              ones in the open are then put where a finer lidar has them, as
#              wide as it has them (measure.py). Low plant
#              pages use the canopy, garden photos and LCDB (build_shrubs.py).
#              The bush floor between and under the trees comes last
#              (build_understorey.py): it keeps clear of the drawn streets,
#              so the streets and wellington steps run it again.
#   impostors  public/trees/impostors.ktx2 (and -small, for phones): the
#              trees' impostor atlas, drawn from their models
#              (trees/impostor.ts) and compressed (needs
#              basisu: brew install basis_universal). Not from data: run it
#              when the models change (test/scene/impostorBake.test.ts says)
#              Also bakes atlas.ktx2 and wetland.ktx2 in public/trees/shrubs, and
#              public/trees/understorey/atlas.ktx2 and public/trees/gardens/atlas.ktx2.
#   aircraft   public/aircraft: paint and window masks for the Wellington fleet.
#   ships      public/ships: ferry paint and ship impostors for the harbour and model browser.
#              Run after changing the ship models or view layout.
#   clouds     public/clouds/noise.bin: the clouds' tiling noise, baked
#              (scripts/clouds/noiseGen.ts). Not from data: run it when the noise
#              changes (test/scene/cloudNoiseBake.test.ts says)
#   landcover  public/terrain/landcover.png, with the trees' canopy folded in,
#              and public/details/turf.bin for parks and sports grounds
#   yards      public/details/yards.ktx2: the city's paving, asphalt, lawns
#              and beds, to half a metre in the centre and 5 m from Tawa to
#              the south coast, from OpenStreetMap, the 2025 aerial photos, the
#              lidar and what's been traced (scripts/cities/wellington's
#              squares/plans and suburbs/*/plans). Keeps off the wellington
#              step's seal, and is run again after it (needs basisu). When only
#              a suburb's plans change, build_suburb_yards.py --traced and then
#              packYards.ts do it, in some four minutes (--draft packs it
#              in seconds, to look at)
#   street     scripts/cities/wellington/street: the central city's stairs,
#              seats, bins, bike racks, bollards and car park bays, and the
#              street trees the lidar missed (scripts/trees/street.json), all
#              OpenStreetMap's. They stand on the streets and clear of the
#              buildings as drawn, so any step that changes either runs it again
#   suburbs    scripts/cities/wellington/suburbs: the same from Tawa to the south
#              coast, with the parks' paths, car parks, courts and playgrounds,
#              off OpenStreetMap, the 2025 aerial photos and what's been traced
#              in each suburb's own plans. Where the paths and drives really run
#              is measured off the photo (seen.py, a few GB of it the first time).
#              When only some plans have changed,
#              ground.py and settle.ts take the suburbs' names, and then the
#              models, turf, fences and plants want baking again
#   farland    public/farland: South Island and Tararua Range meshes from
#              NIWA's grid and the shared coast.png mask for the far sea
#   wind-stations public/wind/stations.json: GWRC's wind stations against
#              the wind at sea (Hilltop, Open-Meteo); tune_wind.py fits the
#              field to it
#   wind       public/wind/field.png: how the land turns and slows the wind
#   footprints .cache/buildings/footprints.json: OSM and LINZ footprints with lidar
#              heights, for past the city (needs the trees' caches)
#   roofs      .cache/buildings/roofs.json: each footprint's roof (flat,
#              single-pitch, gabled or hipped) fitted to the 1m lidar, which
#              it fetches into .cache/buildings/chm1m (~1 GB); run after
#              footprints, before buildings
#   cablecar   public/rail/cablecar.json: the cable car's track (OSM)
#   rooftones  .cache/buildings/roof_tones.json: each roof's grey from the
#              2025 aerial photos (LINZ's open imagery; ~4 GB of sheets
#              cached in .cache/buildings/ortho), read under the roofs the
#              buildings step would draw (dumped by it with ROOF_DUMP), so
#              run it after everything buildings reads, before buildings.
#              Where those don't show one, by the council's own models'
#              photos, if walltones has read them
#   walltones  .cache/buildings/wall_tones.json: how pale each council
#              model's walls are, from its photos (~3 GB in .cache/facades,
#              read into .cache/buildings/faces) and houses graded by eye
#              (wall_grades.json). Needs the Python environment in
#              scripts/buildings/facades.md. Run before rooftones, buildings.
#              Run shelters after buildings when either tone has changed: it
#              names what it hides by seed, and the tones are in that
#   character  .cache/buildings/character.json: WCC character survey matched
#              against the same roof dump. Run before buildings.
#   buildings  public/buildings (WCC I3S, and the footprints past it; less
#              what's on the cable car's track, the highways' own
#              structures, the sign gantries and the power towers (from
#              scripts/cities/wellington/grid.ts); decks, not walls, over the highways'
#              lanes and the railway, so it reads the trains step's
#              network.json: when that or grid.ts changes, run this again;
#              decks too where a model reaches across a street, from the
#              terrain step's .cache/terrain/osm_roads.json, and all deck
#              where it's one of OpenStreetMap's bridges, fetched once to
#              .cache/buildings/osm_bridges.json)
#   heroes     scripts/cities/wellington/heroes.ts: floodlit landmarks (OSM)
#   lakes      standing water outlines and levels
#   rivers     channel cross sections and levels
#   venues     scripts/cities/wellington/venues.ts: venues lit for what's on
#              in them (OSM, and the DEM)
#   airport    public/airport + src/city/wellington/airport.ts
#   models     scenery, landmarks, highways, rail and tunnels
#   landmarks  scripts/cities/wellington/sites.ts
#   port       src/components/scene/port/terminal.ts
#   berths     scripts/cities/wellington/berths.ts: the marinas' berths and
#              moorings (Ethos GIS's survey, fetched once into .cache/moorings;
#              how full each is, by hand in scripts/cities/wellington/moorings.ts); and
#              scripts/cities/wellington/marinaOutlines.ts, their pontoons and breakwaters (OSM,
#              also cached there; after terrain, which says what it has)
#   playground src/components/scene/playground/site.ts: Frank Kitts Park's
#              playground's anchor (OSM) and the DEM's ground under it
#   power      scripts/cities/wellington/grid.ts: Transpower's towers and
#              lines, their heights from the lidar, and the Cook Strait
#              cables. The trees step reads it, to clear what the lidar
#              made of them, and the buildings step, to leave out the
#              council's blocks at the towers: when it changes, run trees,
#              landcover and buildings again
#   signs      public/roads/signs.json: the signs along the highways there's
#              evidence for (OSM, NZTA), on roads.json's carriageways; what
#              for, in scripts/traffic/signs.evidence.json
#   tunnels    public/tunnels/tunnels.json: the road tunnels (the highways'
#              from roads.json, the rest OSM)
#   sheep      Grazing groups on open hills (after fences and landcover)
#   fences     public/details/fences: OSM's fences, walls, hedges, retaining
#              walls and guard rails, and the fences between homes and the
#              decks, pools and trampolines in their yards from the aerial
#              photos, on the terrain's ground, in tiles (needs
#              terrain's OSM buildings cache, to leave out what's inside them,
#              and the wellington step, for the gaps where drives go through)
#   buses      public/buses/routes.json (Metlink GTFS), through the tunnels,
#              then settled on the roads as they're drawn
#              (scripts/buses/settle.ts): any step that changes the roads
#              does that again
#   trains     public/rail/network.json, public/rail/crossings.json: the
#              level crossings on it (OSM), and public/rail/stations.json:
#              where trains call (Metlink GTFS). The models step gives its
#              bridges decks and piers (scripts/trains/piers.mjs), clear of
#              the roads below
#              Sidings in a street are laid flush with it
#              (scripts/trains/settle.ts), before the models step and after
#              any that changes the roads
#   stars      src/components/scene/sky/stars.ts (d3-celestial)
#
# Everything after landcover reads ground heights from public/terrain.
# Downloads are cached in .cache/, so a rerun is mostly local. The terrain
# and farland steps need BATHYMETRY: the path to NIWA's NZ bathymetry grid
# (nzbathy_2016.tif).

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

ALL=(terrain lakes rivers traffic streets lamps parking wellington shelters trees gardens impostors ships aircraft clouds landcover yards farland wind-stations wind footprints roofs cablecar walltones rooftones character buildings heroes venues airport landmarks port berths playground models power signs tunnels fences street suburbs sheep buses trains stars)
VENV=.venv-terrain
PY="$VENV/bin/python"

for step in "$@"; do
  if [[ ! " ${ALL[*]} " =~ " $step " ]]; then
    echo "unknown step: $step (one of: ${ALL[*]})" >&2
    exit 1
  fi
done
STEPS=("${@:-${ALL[@]}}")

wants() {
  [[ " ${STEPS[*]} " =~ " $1 " ]]
}

python_env() {
  if [[ ! -x "$PY" ]]; then
    echo "creating $VENV"
    python3 -m venv "$VENV"
    "$PY" -m pip install -q -r scripts/terrain/requirements.txt
  fi
}

run() {
  local step=$1
  shift
  echo
  echo "=== $step"
  local start=$SECONDS
  "$@"
  echo "=== $step done in $((SECONDS - start))s"
}

if wants lakes || wants rivers || wants wellington || wants yards || wants street || wants suburbs || wants shelters || wants parking || wants lamps || wants terrain || wants traffic || wants trees || wants landcover || wants farland || wants wind-stations || wants wind || wants footprints || wants rooftones || wants character || wants power || wants gardens || wants sheep; then
  python_env
fi

if wants terrain || wants landcover || wants trees || wants footprints; then
  run outlines "$PY" -I scripts/buildings/fetch_outlines.py
fi
wants terrain && run terrain "$PY" -I scripts/terrain/build_tiles.py
# Trees and building clearance must see the updated structure survey.
wants power && run power "$PY" -I scripts/power/build_power.py
wants traffic && run traffic node scripts/traffic/build_roads.mjs
wants traffic && run decks "$PY" -I scripts/traffic/build_decks.py
wants trains && run trains node scripts/trains/build_rail.mjs
wants trees && run canopy "$PY" -I scripts/trees/build_trees.py fetch
if wants trees || wants footprints; then
  run footprints "$PY" -I scripts/buildings/build_footprints.py
fi
if wants trees || wants roofs; then
  run roof-lidar "$PY" -I scripts/buildings/fetch_roof_lidar.py
fi
wants trees && run trees "$PY" -I scripts/trees/build_trees.py
wants trees && run scrub "$PY" -I scripts/trees/build_trees.py scrub
wants trees && run species-fetch "$PY" -I scripts/trees/build_species.py fetch
wants trees && run shrubs "$PY" -I scripts/trees/build_shrubs.py
wants trees && run species "$PY" -I scripts/trees/build_species.py
wants impostors && run impostors npx jiti scripts/trees/bake_atlas.ts
wants impostors && run shrub-impostors npx jiti scripts/assets/bake.ts plants
wants aircraft && run aircraft npx jiti scripts/flights/liveries.ts
wants ships && run liveries npx jiti scripts/vessels/liveries.ts
wants ships && run ships npx jiti scripts/assets/bake.ts ships
wants clouds && run clouds npx jiti scripts/clouds/bake_noise.ts
if wants landcover; then
  run landcover "$PY" -I scripts/terrain/build_tiles.py landcover
  run turf "$PY" -I scripts/terrain/build_turf.py
fi
wants farland && run farland "$PY" -I scripts/farland/build_farland.py
wants wind-stations && run wind-stations "$PY" -I scripts/wind/build_stations.py
wants wind && run wind "$PY" -I scripts/wind/build_wind.py
wants roofs && run roofs node scripts/buildings/fit_roofs.mjs
wants cablecar && run cablecar node scripts/trains/build_cablecar.mjs
if wants walltones || wants rooftones || wants character; then
  run roof-dump env ROOF_DUMP=.cache/buildings/roofs_dump.bin node scripts/buildings/build_tiles.mjs
fi
wants character && run character "$PY" -I scripts/buildings/build_character.py
if wants walltones; then
  run wall-photos .cache/facades/venv/bin/python scripts/buildings/sample_faces.py
  run walltones .cache/facades/venv/bin/python scripts/buildings/build_wall_tones.py
fi
wants rooftones && run rooftones "$PY" -I scripts/buildings/build_roof_tones.py
wants buildings && run buildings node scripts/buildings/build_tiles.mjs
wants streets && run streets node scripts/traffic/build_streets.mjs
if wants traffic && ! wants streets; then
  run ramp-tapers node scripts/traffic/build_merges.mjs
fi
# The surveyed squares hold their own copy of the streets they don't replace.
if wants streets && ! wants wellington; then
  run survey-streets "$PY" scripts/traffic/wellington/pack.py
  run survey-tapers node scripts/traffic/build_merges.mjs
fi
wants streets && run road-audit node scripts/traffic/check_roads.mjs
if wants trees || wants streets; then
  run clearance node scripts/traffic/clearance.mjs --write
fi
wants lamps && run lamps "$PY" -I scripts/traffic/build_lamps.py
wants heroes && run heroes node scripts/buildings/build_heroes.mjs
wants lakes && run lakes "$PY" -I scripts/lakes/build_lakes.py
wants rivers && run rivers "$PY" -I scripts/rivers/build_rivers.py
wants venues && run venues node scripts/events/build_venues.mjs
wants airport && run airport node scripts/airport/build_airfield.mjs
wants landmarks && run landmarks node scripts/landmarks/build_sites.mjs
wants port && run port node scripts/port/build_port.mjs
wants berths && run berths node scripts/vessels/build_berths.mjs
wants playground && run playground node scripts/playground/build_playground.mjs
wants signs && run signs node scripts/traffic/build_signs.mjs
wants tunnels && run tunnels node scripts/tunnels/build_tunnels.mjs
if wants fences || wants wellington; then
  run barriers node scripts/details/build_fences.mjs --fetch
fi
if wants parking; then
  run roadbeds node scripts/traffic/bake_terrain.mjs --regional --if-needed
fi
wants parking && run parking "$PY" -I scripts/traffic/build_parking.py
if wants wellington; then
  run wellington-survey "$PY" scripts/traffic/wellington/fetch.py
  run photos "$PY" scripts/gardens/detect.py
  run fine-photos "$PY" scripts/gardens/detect.py --fine
  run kerbsides "$PY" scripts/gardens/streets.py
  run wellington "$PY" scripts/traffic/wellington/build.py
elif wants shelters; then
  run terrain-surface node scripts/traffic/bake_terrain.mjs --if-needed
  run shelters "$PY" scripts/traffic/wellington/shelters.py
fi
wants trains && run crossings node scripts/trains/build_crossings.mjs
wants trains && run stations node scripts/trains/build_stations.mjs
if wants wellington || wants streets || wants shelters || wants traffic || wants terrain; then
  run survey-pages npm run bake:survey
fi
if wants trains || wants streets || wants wellington || wants traffic || wants terrain; then
  run terrain-surface node scripts/traffic/bake_terrain.mjs --if-needed
  # Under the courts and steps, from the ground with the streets cut into it.
  run level-ground "$PY" -I scripts/terrain/level_ground.py
  run terrain-levelled node scripts/traffic/bake_terrain.mjs --if-needed
  run sidings npx jiti scripts/trains/settle.ts
fi
if wants models || wants trees || wants shelters || wants traffic || wants trains || wants tunnels || wants power || wants lakes || wants rivers || wants venues || wants berths || wants wellington || wants streets || wants airport || wants terrain || wants landmarks || wants port || wants playground || wants cablecar; then
  run models npm run bake:models
fi
# From here on things are checked against the roads and buildings as drawn.
if wants buildings || wants streets || wants wellington || wants traffic || wants trains; then
  run road-structures npx jiti scripts/placement/structures.ts
fi
if wants buildings || wants heroes || wants wellington || wants shelters || wants streets || wants traffic || wants trains; then
  run prepared-buildings node scripts/buildings/bake.mjs
fi
if wants fences || wants wellington || wants streets || wants traffic || wants terrain; then
  run fences node scripts/details/build_fences.mjs
fi
if wants yards || wants wellington; then
  run yards "$PY" -I scripts/terrain/build_yards.py
fi
# How wide the city's trees are, off finer lidar: an hour, and it picks up where it stopped.
if wants trees; then
  run tree-seeds npx jiti scripts/trees/found.ts seeds
  run tree-crowns "$PY" -I scripts/trees/measure.py look
  run tree-sizes "$PY" -I scripts/trees/measure.py write
fi
if wants trees || wants streets || wants wellington || wants buildings || wants traffic || wants trains; then
  run tree-fit npx jiti scripts/trees/fit.ts
fi
if wants trees; then
  run tree-found npx jiti scripts/trees/found.ts again
fi
if wants street || wants parking || wants trees || wants streets || wants wellington || wants buildings || wants traffic || wants trains; then
  run street-things "$PY" -I scripts/cities/wellington/street/collect.py
  run street npx jiti scripts/cities/wellington/street/settle.ts
fi
if wants suburbs || wants yards || wants street || wants parking || wants trees || wants streets || wants wellington || wants buildings || wants traffic || wants trains; then
  run suburb-things "$PY" -I scripts/cities/wellington/suburbs/collect.py
  # Where the photo has the paths and drives: half an hour or more if the ways have changed.
  run suburb-ways "$PY" -I scripts/cities/wellington/suburbs/seen.py
  run footbridges "$PY" -I scripts/cities/wellington/suburbs/footbridges.py
  run suburb-ground "$PY" -I scripts/cities/wellington/suburbs/ground.py
  run suburbs npx jiti scripts/cities/wellington/suburbs/settle.ts
  run suburb-yards "$PY" -I scripts/terrain/build_suburb_yards.py --fresh
  run yards-pack npx jiti scripts/terrain/packYards.ts
  run suburb-turf "$PY" -I scripts/terrain/build_turf.py
  run street-models npm run bake:models
  run tree-pages npx jiti scripts/trees/pack.ts
fi
if wants trees || wants streets || wants wellington; then
  run understorey "$PY" -I scripts/trees/build_understorey.py
fi
if wants gardens || wants trees || wants wellington; then
  run photos "$PY" scripts/gardens/detect.py
  run gardens "$PY" scripts/gardens/build_gardens.py
fi
if wants street || wants suburbs || wants trees || wants streets || wants wellington || wants shelters || wants terrain || wants trains || wants landmarks || wants models; then
  run plants npm run bake:plants
fi
wants sheep && run sheep "$PY" -I scripts/details/build_sheep.py
wants buses && run buses node scripts/buses/build_routes.mjs
if wants buses || wants streets || wants wellington || wants traffic || wants terrain || wants tunnels; then
  run bus-heights npx jiti scripts/buses/settle.ts
fi
wants stars && run stars node scripts/sky/build_stars.mjs

echo
echo "built: ${STEPS[*]}"
