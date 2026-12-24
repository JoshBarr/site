// The fixed views the before/after sheets are shot from: a few set views
// (src/components/scene/shots/shots.ts) across the day and the weather.
// Each is the query string after `/scene?`, less what every shot shares.

/** Times on 2026-11-10, NZDT (UTC+13): sunrise ~05:58, sunset ~20:22. */
const NOON = "2026-11-10T00:00:00Z"; // 13:00
const EVENING = "2026-11-10T06:20:00Z"; // 19:20, the sun ~8° up
const DUSK = "2026-11-10T07:45:00Z"; // 20:45, just under
const TWILIGHT = "2026-11-10T07:32:00Z"; // 20:32, the sun ~2° under
const NIGHT = "2026-11-10T10:30:00Z"; // 23:30
const MORNING = "2026-11-09T19:45:00Z"; // 08:45, the sun ~30° up

const MOON = "2026-11-22T12:30:00Z"; // 01:30 on the 23rd, the Moon near full

const CLEAR = "cloud=0";
const HALF = "cloud=50";
const OVERCAST = "cloud=100";
const RAIN = "cloud=90&rain=4";

/**
 * No cloud, no rain and 30 km of air, whatever that hour's weather was: the
 * sky and the low sun, without the mist the recorded evening had.
 */
const FINE = "cloud=0&rain=0&vis=30000";

/**
 * A grey morning: the airport's sensor reading 9 km under a broken deck, as
 * on 2026-11-21, when the scene looked flat and glaring.
 */
const HAZY = "cloud=75&rain=0&vis=9000";

/**
 * Every shot holds the clock (and with it the cloud's drift) and the wind,
 * so two runs differ only by the waves and the cloud's jitter.
 */
const SHARED = "freeze";
const WIND = "wind=8,340";
const GALE = "wind=15,340";

/**
 * From Miramar up at the Moon, low in the north-north-west at MOON: for
 * its glow in the cloud round it.
 */
const AT_MOON = "cam=1750000,5427800,140,1745620,5436790,5200";

/** And at the Sun, due east and 30° up at MORNING. */
const AT_SUN = "cam=1750000,5427800,140,1760000,5428300,5900";

/**
 * From over the harbour across the city at the Sun going down in the
 * west-south-west, 8° up at EVENING: for its glow in the haze. Dry, with a
 * little cloud and 20 km of air, whatever that evening's weather was.
 */
const AT_SUNSET = "cam=1751500,5428900,400,1745730,5427250,900";
const GLOW = "cloud=30&rain=0&vis=20000";

/** Across Cook Strait to Tapuae-o-Uenuku, magnified to see individual slopes. */
const RANGES = "cam=1739600,5423600,650,1735370,5420200,660&zoom=13";

/** A street of houses from ~80 m up and ~250 m off. */
const HOUSES_NEWTOWN = "cam=1749300,5424900,120,1749450,5425100,33";
const HOUSES_MT_VICTORIA = "cam=1749800,5426800,150,1749950,5427000,97";
const HOUSES_TITAHI = "cam=1754100,5447350,120,1754250,5447550,12";
const HOUSES_CANNONS_CREEK = "cam=1757700,5445550,170,1757850,5445750,78";
const HOUSES_PETONE = "cam=1758000,5434150,90,1758150,5434350,2";
const STREET_PETONE = "cam=1758063.97,5434352.42,9,1758137.67,5434321.31,2";
const FACADES_PETONE = "cam=1758066,5434354,10,1758094,5434325,5&zoom=2";

/** WCC textured wall with three windows and a door in the openings pilot. */
const OPENINGS_NEWTOWN = "cam=1749092,5425172,29,1749090,5425183,27&zoom=1.1";

/** Surveyed bay villa, Arts and Crafts house and single-storey villas. */
const FACADES_NEWTOWN = "cam=1749456,5425062,48,1749442,5425045,42&zoom=1.15";

/** Nearly straight down over Newtown, to set beside the aerial photo. */
const ROOFS_NEWTOWN = "cam=1749450,5425000,380,1749450,5425110,30";

/** Closer, ~60 m off and ~30 m up: eaves, fascias, gables. */
const EAVES_NEWTOWN = "cam=1749370,5425030,62,1749440,5425110,36";
const EAVES_TITAHI = "cam=1754190,5447490,45,1754250,5447560,14";

/**
 * Trees of the kinds the build names (scripts/trees/build_species.py): the
 * row of Norfolk Island pines OpenStreetMap has in Titahi Bay, the most
 * kānuka on the land cover's mānuka/kānuka land (above Belmont), and the
 * most tree ferns, in the native bush west of Karori.
 */
const TREES_NORFOLK = "cam=1754290,5445350,45,1754140,5445450,8";
const TREES_KANUKA = "cam=1764300,5443800,420,1764600,5444200,305";
const TREES_FERN = "cam=1742750,5426850,330,1742600,5427000,300";

/** Across the Ōrongorongo valley, with forest filling most of the frame. */
const TREES_ORONGORONGO = "cam=1767156,5422746,440,1768110,5426450,310";

/** Where OpenStreetMap's fences are densest, from ~50 m up and ~230 m off. */
const FENCES_MIRAMAR = "cam=1751975,5424700,50,1752125,5424875,3";
const FENCES_CANNONS_CREEK = "cam=1756725,5445450,150,1756875,5445625,72";
const FENCES_SEAVIEW = "cam=1760225,5433575,50,1760375,5433750,2";

/** [name, shot id (or a cam=…), time, weather, wind if not WIND]. */
const LIST = [
  [
    "forest-town-belt",
    "cam=1749720,5426740,137,1750070,5426760,127",
    NOON,
    FINE,
  ],
  ["gardens-karori", "cam=1745200,5428140,208,1745160,5428190,179", NOON, FINE],
  ["gardens-aotea", "cam=1755350,5445305,75,1755380,5445370,42", NOON, FINE],
  ["aotea-bush", "cam=1755804,5445669,85,1755427,5445914,14", NOON, FINE],
  ["aotea-scrub", "cam=1755670,5445460,95,1755569,5445569,48", NOON, FINE],
  [
    "hutt-fog",
    "cam=1756390,5433090,205,1760220,5436600,30&fog=valley",
    MORNING,
    FINE,
  ],
  [
    "harbour-fog",
    "cam=1750420,5422605,400,1754050,5431400,45&fog=sea",
    MORNING,
    FINE,
  ],
  [
    "traffic-lights-night",
    "cam=1748356,5427330,20,1748354,5427393,17&traffic=jam",
    NIGHT,
    FINE,
  ],
  [
    "traffic-mist-night",
    "cam=1748352,5427332,22,1748359,5427377,16&traffic=jam",
    NIGHT,
    "cloud=0&rain=0&vis=1100",
  ],
  [
    "traffic-wet-night",
    "cam=1748352,5427332,22,1748359,5427377,16&traffic=jam",
    NIGHT,
    "cloud=80&rain=3&vis=3500",
  ],
  [
    "wet-night-overview",
    "cam=1747367.9,5426496.97,401.98,1747830.6,5427521.84,16&traffic=jam",
    NIGHT,
    "cloud=80&rain=3&vis=3500",
  ],
  ["hutt-valley", "cam=1759250,5436550,175,1758950,5437120,22", NOON, FINE],
  ["aotea-rail", "cam=1755395,5446050,38,1755580,5446250,4", NOON, FINE],
  ["porirua-wires", "cam=1754720,5444730,6.8,1754723,5444790,5", NOON, FINE],
  ["porirua-lamps", "cam=1755460,5445605,35,1755448,5445640,22", NIGHT, FINE],
  ["hutt-lamps", "cam=1759051,5437152,143,1759028,5437170,135", DUSK, FINE],
  ["porirua-west", "cam=1755804,5445669,85,1755440,5445515,22", NOON, FINE],
  // The portal from a driver's height catches fences and terrain in the bore.
  [
    "road-terrace-south",
    "cam=1748354,5427370,22,1748354,5427403,24",
    MORNING,
    FINE,
  ],
  [
    "road-terrace-north",
    "cam=1748397,5427922,58,1748363,5427855,34",
    NOON,
    FINE,
  ],
  [
    "road-terrace-exit",
    "cam=1748650,5428440,154,1748548,5428298,31",
    NOON,
    FINE,
  ],
  [
    "road-porirua-ramp",
    "cam=1754724,5444832,32,1754727,5444953,10",
    NOON,
    FINE,
  ],
  ["road-lyttelton", "cam=1754703,5444179,32,1754640,5444246,6", NOON, FINE],
  ["road-ferry-link", "cam=1749619,5430178,40,1749532,5430222,9", NOON, FINE],
  // Long open sightline up SH1 towards Ngauranga.
  [
    "road-ngauranga-rush",
    "cam=1749984,5430800,57,1751530,5431839,4&traffic=jam",
    "2026-11-10T04:15:00Z",
    "cloud=0&rain=0",
  ],
  // Weekday evening peak, looking north from the Terrace Tunnel's
  // south approach. Force a queue for a repeatable heavy traffic view.
  [
    "road-terrace-rush",
    "cam=1748356,5427330,20,1748354,5427393,17&traffic=jam",
    "2026-11-10T04:15:00Z",
    "cloud=0&rain=0",
  ],
  ["road-tinakori", "cam=1748425,5428818,157,1748492,5428920,34", NOON, FINE],
  ["road-murphy", "cam=1749108,5429765,161,1748987,5429532,19", NOON, FINE],
  ["road-bolton", "cam=1748625,5428798,142,1748513,5428660,32", NOON, FINE],
  ["road-hawkestone", "cam=1748740,5429110,149,1748633,5429224,30", NOON, FINE],

  ["overview-noon-clear", "overview", NOON, CLEAR],
  ["overview-noon-half", "overview", NOON, HALF],
  ["overview-noon-overcast", "overview", NOON, OVERCAST],
  ["overview-evening-clear", "overview", EVENING, CLEAR],
  ["overview-dusk-half", "overview", DUSK, HALF],
  ["overview-night-clear", "overview", NIGHT, CLEAR],
  [
    "ranges-tararua",
    "cam=1756000,5445700,650,1791500,5465000,1250&zoom=9",
    "2026-08-25T00:00:00Z",
    FINE,
  ],
  ["ranges-evening", RANGES, EVENING, FINE],
  ["ranges-winter", RANGES, "2026-08-25T00:00:00Z", FINE],
  ["ranges-overcast", RANGES, NOON, "cloud=100&rain=0&vis=30000"],
  ["ranges-moon", RANGES, MOON, FINE],
  ["harbour-noon-half", "harbour", NOON, HALF],
  ["harbour-evening-clear", "harbour", EVENING, CLEAR],
  ["harbour-noon-rain", "harbour", NOON, RAIN],
  ["detail-playground", "playground", NOON, FINE],
  [
    "detail-playground-mid",
    "cam=1749150,5427921,178,1748949,5427921,3",
    NOON,
    FINE,
  ],
  [
    "detail-playground-far",
    "cam=1749770,5427921,670,1748949,5427921,3",
    NOON,
    FINE,
  ],
  ["detail-bucket", "cam=1748728,5427271,13,1748733,5427280,11.5", NOON, FINE],
  [
    "detail-cable-car",
    "cam=1748057,5428064,141,1748028,5428058,140",
    NOON,
    FINE,
  ],
  ["detail-cranes", "cam=1750110,5428750,95,1749822,5429030,32", NOON, FINE],
  ["detail-port-far", "cam=1753300,5425800,530,1749822,5429030,32", NOON, FINE],
  ["waterfront-noon-clear", "waterfront", NOON, CLEAR],
  ["waterfront-evening-half", "waterfront", EVENING, HALF],
  ["waterfront-night-clear", "waterfront", NIGHT, CLEAR],
  // Look east with the low sun behind the camera. Buildings to the west
  // cast onto the foreground façade, outside the main camera's selection.
  [
    "park-sunset",
    "cam=1749080,5427450,85,1749320,5427510,4",
    EVENING,
    FINE,
    "wind=0,340",
  ],
  [
    "park-morning",
    "cam=1749510,5427170,55,1749330,5427200,10",
    "2026-11-09T18:11:00Z",
    FINE,
    "wind=0,340",
  ],
  ["oriental-bay-noon-half", "oriental-bay", NOON, HALF],
  ["mt-victoria-noon-overcast", "mt-victoria", NOON, OVERCAST],
  ["airport-dusk-overcast", "airport", DUSK, OVERCAST],
  ["west-wind-evening-half", "west-wind", EVENING, HALF],
  // Fine air, for the sky's own light through the evening.
  ["overview-noon-fine", "overview", NOON, FINE],
  ["overview-evening-fine", "overview", EVENING, FINE],
  ["overview-twilight-fine", "overview", TWILIGHT, FINE],
  ["mt-victoria-evening-fine", "mt-victoria", EVENING, FINE],
  // A hazy morning, for the haze's thickness and glare.
  ["overview-morning-hazy", "overview", MORNING, HAZY],
  // Same broken deck viewed from within it and above it, looking west.
  [
    "air-inside",
    "cam=1752500,5429000,980,1747500,5428700,900",
    MORNING,
    "cloud=65&base=750&rain=0&vis=12000",
  ],
  [
    "air-above",
    "cam=1752500,5429000,3700,1747500,5428700,150",
    MORNING,
    "cloud=65&base=750&rain=0&vis=12000",
  ],
  ["kaukau-morning-hazy", "kaukau", MORNING, HAZY],
  ["west-wind-morning-hazy", "west-wind", MORNING, HAZY],
  ["petone-morning-hazy", "petone", MORNING, HAZY],
  // The Moon and the Sun through broken cloud, for their glow.
  ["moon-night-half", AT_MOON, MOON, HALF],
  ["moon-night-hazy", AT_MOON, MOON, HAZY],
  ["sun-morning-half", AT_SUN, MORNING, HALF],
  ["sun-morning-hazy", AT_SUN, MORNING, HAZY],
  ["city-sunset-glow", AT_SUNSET, EVENING, GLOW],
  // A northerly gale, for the sea's lee calms.
  ["harbour-noon-gale", "harbour", NOON, CLEAR, GALE],
  ["oriental-bay-noon-gale", "oriental-bay", NOON, CLEAR, GALE],
  ["mt-victoria-noon-gale", "mt-victoria", NOON, CLEAR, GALE],
  // Close over houses, for roofs, eaves, fences and garden trees: the
  // council's models (Newtown, Mt Victoria) and lidar-fitted footprints
  // past them (Titahi Bay and Cannons Creek in Porirua, Petone).
  ["houses-newtown-noon-fine", HOUSES_NEWTOWN, NOON, FINE],
  ["houses-newtown-evening-fine", HOUSES_NEWTOWN, EVENING, FINE],
  ["houses-mt-victoria-noon-fine", HOUSES_MT_VICTORIA, NOON, FINE],
  ["houses-titahi-noon-fine", HOUSES_TITAHI, NOON, FINE],
  [
    "houses-cannons-creek-noon-half",
    HOUSES_CANNONS_CREEK,
    NOON,
    "cloud=50&rain=0",
  ],
  ["houses-petone-noon-fine", HOUSES_PETONE, NOON, FINE],
  ["houses-petone-night-fine", HOUSES_PETONE, NIGHT, FINE],
  ["street-petone", STREET_PETONE, NOON, FINE],
  ["street-petone-night", STREET_PETONE, NIGHT, FINE],
  ["facades-petone", FACADES_PETONE, MORNING, FINE],
  ["facades-petone-evening", FACADES_PETONE, EVENING, FINE],
  ["facades-petone-night", FACADES_PETONE, NIGHT, FINE],
  // Residential parking and a dense surface lot. Compare with ?off=parking.
  [
    "parking-petone",
    "cam=1757879.92,5434491.9,6.02,1757868.48,5434491.2,2.57",
    NOON,
    FINE,
  ],
  ["parking-airport", "cam=1751712,5422755,41,1751708,5422910,6", NOON, FINE],
  [
    "architecture-state",
    "cam=1751823,5423591,13,1751820,5423565,6&zoom=1.15",
    NOON,
    FINE,
  ],
  [
    "architecture-wide",
    "cam=1751964,5424715,14,1751936,5424697,6&zoom=1.25",
    MORNING,
    FINE,
  ],
  [
    "architecture-plaster",
    "cam=1750562,5424257,14,1750543,5424235,7&zoom=1.2",
    MORNING,
    FINE,
  ],
  [
    "architecture-terrace",
    "cam=1748948,5427003,20,1748926,5426990,12&zoom=1.3",
    MORNING,
    FINE,
  ],
  [
    "architecture-cbd",
    "cam=1748940,5427950,91,1748650,5427860,57&zoom=1.4",
    MORNING,
    FINE,
  ],
  [
    "architecture-cbd-night",
    "cam=1748940,5427950,91,1748650,5427860,57&zoom=1.4",
    NIGHT,
    FINE,
  ],
  ["openings-newtown", OPENINGS_NEWTOWN, NOON, FINE],
  ["openings-newtown-night", OPENINGS_NEWTOWN, NIGHT, FINE],
  ["facades-newtown", FACADES_NEWTOWN, NOON, FINE],
  ["facades-newtown-night", FACADES_NEWTOWN, NIGHT, FINE],
  ["roofs-newtown-noon-fine", ROOFS_NEWTOWN, NOON, FINE],
  ["eaves-newtown-noon-fine", EAVES_NEWTOWN, NOON, FINE],
  ["eaves-newtown-night-fine", EAVES_NEWTOWN, NIGHT, FINE],
  ["eaves-titahi-noon-fine", EAVES_TITAHI, NOON, FINE],
  ["fences-miramar-noon-fine", FENCES_MIRAMAR, NOON, FINE],
  ["fences-cannons-creek-evening-fine", FENCES_CANNONS_CREEK, EVENING, FINE],
  ["fences-seaview-noon-fine", FENCES_SEAVIEW, NOON, FINE],
  ["trees-norfolk-titahi-noon-fine", TREES_NORFOLK, NOON, FINE],
  [
    "sheep-close",
    "cam=1743709,5424495,470,1743708.45,5424499.7,466.35",
    NOON,
    FINE,
  ],
  [
    "sheep-long-gully",
    "cam=1743704,5424488,473,1743712,5424504,466",
    NOON,
    FINE,
  ],
  [
    "sheep-terawhiti",
    "cam=1740360,5429040,387,1740392,5429104,355",
    NOON,
    FINE,
  ],
  ["trees-kanuka-belmont-noon-fine", TREES_KANUKA, NOON, FINE],
  ["trees-fern-karori-noon-fine", TREES_FERN, NOON, FINE],
  ["trees-orongorongo-noon-fine", TREES_ORONGORONGO, NOON, FINE],
  // Look along Waitangi Park's western beds, then check surveyed scrub.
  ["wetland-close", "cam=1749397,5427344,9,1749370,5427400,4", NOON, FINE],
  ["scrub-close", "cam=1749478,5427265,5.6,1749472,5427262,4.5", NOON, FINE],
  ["flax-close", "cam=1755904,5420964,26,1755904,5420992,23.2", NOON, FINE],
  ["scrub-hill", "cam=1755670,5445460,95,1755569,5445569,48", NOON, FINE],
];

export const VIEWS = LIST.map(([name, shot, t, weather, wind = WIND]) => ({
  name,
  query: [
    shot.includes("=") ? shot : `shot=${shot}`,
    `t=${t}`,
    weather,
    wind,
    SHARED,
  ]
    .filter(Boolean)
    .join("&"),
}));
