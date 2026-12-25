type Licence = { name: string; href: string };

type Credit = {
  what: string;
  /** Who to credit, linked, and how they ask to be named. */
  who: { name: string; href: string }[];
  licence?: Licence;
};

const CC_BY: Licence = {
  name: "CC BY 4.0",
  href: "https://creativecommons.org/licenses/by/4.0/",
};

const CC_BY_NZ: Licence = {
  name: "CC BY 3.0 NZ",
  href: "https://creativecommons.org/licenses/by/3.0/nz/",
};

const CC_BY_SA: Licence = {
  name: "CC BY-SA 4.0",
  href: "https://creativecommons.org/licenses/by-sa/4.0/",
};

const ODBL: Licence = {
  name: "ODbL",
  href: "https://opendatacommons.org/licenses/odbl/1-0/",
};

export const credits: { title: string; entries: Credit[] }[] = [
  {
    title: "Natural environment",
    entries: [
      {
        what: "Terrain, tree canopy, cadastral parcels, building outlines, heights and roof shapes",
        who: [
          {
            name: "Toitū Te Whenua Land Information New Zealand",
            href: "https://data.linz.govt.nz",
          },
        ],
        licence: CC_BY,
      },
      {
        what: "Streets, driveways, crossings, street lamps, electrified railways, building outlines, fences and named trees",
        who: [
          {
            name: "© OpenStreetMap contributors",
            href: "https://www.openstreetmap.org/copyright",
          },
        ],
        licence: ODBL,
      },
      {
        what: "Wellington carriageways, kerbs, parking areas, footpaths and bus shelter footprints adapted for the scene",
        who: [
          {
            name: "© Wellington City Council",
            href: "https://data-wcc.opendata.arcgis.com",
          },
        ],
        licence: CC_BY,
      },
      {
        what: "3D building models",
        who: [
          {
            name: "© Wellington City Council and AAM Ltd",
            href: "https://data-wcc.opendata.arcgis.com",
          },
        ],
        licence: CC_BY,
      },
      {
        what: "Waterfront structures, gardens, driveways, paths, fences, street widths, low vegetation and roof tones from 2025 aerial photography",
        who: [
          {
            name:
              "Wellington, Porirua, Hutt and Upper Hutt City Councils, and " +
              "Greater Wellington, via Toitū Te Whenua LINZ",
            href: "https://data.linz.govt.nz",
          },
        ],
        licence: CC_BY,
      },
      {
        what: "Tree species and land cover",
        who: [
          {
            name: "Land Cover Database (LCDB v3), Manaaki Whenua – Landcare Research and the Ministry for the Environment, via Greater Wellington",
            href: "https://lris.scinfo.org.nz/layer/48304",
          },
        ],
        licence: CC_BY_NZ,
      },
      {
        what: "Seafloor and the South Island skyline",
        who: [{ name: "NIWA", href: "https://koordinates.com/layer/8678/" }],
        licence: CC_BY_NZ,
      },
      {
        // The berths and how full each place was; the boats in them are made up.
        what: "Marina berths and moorings",
        who: [{ name: "Ethos GIS", href: "https://www.ethosgis.com" }],
      },
      {
        what: "Bird sightings",
        who: [{ name: "eBird", href: "https://ebird.org" }],
      },
    ],
  },
  {
    title: "The elements",
    entries: [
      {
        what: "Weather forecasts",
        who: [{ name: "MetService", href: "https://www.metservice.com" }],
      },
      {
        what: "Weather observations at Wellington Airport",
        who: [
          {
            name: "NOAA's Aviation Weather Center",
            href: "https://aviationweather.gov",
          },
        ],
      },
      {
        what: "Cloud cover from Himawari-9",
        who: [
          { name: "JMA", href: "https://www.jma.go.jp/jma/indexe.html" },
          { name: "CIRA's SLIDER", href: "https://slider.cira.colostate.edu" },
        ],
      },
      {
        // RainViewer's terms ask for its name and this link; the radars are
        // MetService's.
        what: "Rain radar",
        who: [
          { name: "RainViewer", href: "https://www.rainviewer.com/" },
          { name: "MetService", href: "https://www.metservice.com" },
        ],
      },
      {
        what: "Rain gauges and wind stations",
        who: [
          {
            name: "Greater Wellington Regional Council",
            href: "https://www.gw.govt.nz/environment/environmental-data-and-information/",
          },
        ],
      },
      {
        // Served without a licence said; GWRC's terms for it are unconfirmed.
        what: "Waves off Baring Head",
        who: [
          {
            name: "Greater Wellington Regional Council",
            href: "https://www.gw.govt.nz/environment/environmental-data-and-information/",
          },
        ],
      },
      {
        what: "Earthquakes and the tide at Queens Wharf",
        who: [{ name: "GeoNet", href: "https://www.geonet.org.nz" }],
        licence: CC_BY,
      },
      {
        what: "Stars and constellations",
        who: [
          {
            name: "d3-celestial",
            href: "https://github.com/ofrohn/d3-celestial",
          },
          {
            name: "David Nash’s HYG database",
            href: "https://www.astronexus.com/projects/hyg",
          },
        ],
        licence: CC_BY_SA,
      },
      {
        what: "Satellite orbits",
        who: [{ name: "CelesTrak", href: "https://celestrak.org" }],
      },
    ],
  },
  {
    title: "Human presence",
    entries: [
      {
        what: "Ship positions",
        who: [
          { name: "Open Waters AIS", href: "https://openwaters.io/ais/" },
          { name: "AISHub", href: "https://www.aishub.net" },
        ],
      },
      {
        what: "Aircraft positions",
        who: [{ name: "adsb.lol", href: "https://adsb.lol" }],
        licence: ODBL,
      },
      {
        what: "Flight routes",
        who: [{ name: "adsb.im", href: "https://adsb.im" }],
      },
      {
        what: "Train and bus positions, bus routes and the cable car timetable",
        who: [{ name: "Metlink", href: "https://opendata.metlink.org.nz" }],
        licence: CC_BY,
      },
      {
        // The speed limits are its National Speed Limit Register's. NZTA
        // doesn't publish what its lane signs show: the scene estimates it from
        // the register and the speeds (traffic/signs/limits.ts).
        what: "Traffic speeds, counts, signs and speed limits",
        who: [
          {
            name: "NZTA",
            href: "https://www.nzta.govt.nz/traffic-and-travel-information/use-our-data/",
          },
        ],
        licence: CC_BY,
      },
    ],
  },
  {
    title: "Power",
    entries: [
      {
        what: "Pylons and power lines",
        who: [
          {
            name: "Transpower New Zealand",
            href: "https://data-transpower.opendata.arcgis.com",
          },
        ],
        licence: CC_BY,
      },
      {
        // Its website's terms reserve its contents: no open licence.
        what: "Power flows across Cook Strait and North Island demand",
        who: [
          {
            name: "Transpower New Zealand",
            href: "https://www.transpower.co.nz/system-operator/live-system-and-market-data/consolidated-live-data",
          },
        ],
      },
      {
        // Only once the poller has a key for it (lib/gridFlow.ts).
        what: "Substation demand and wind farm output",
        who: [
          {
            name: "Electricity Authority",
            href: "https://www.emi.ea.govt.nz",
          },
        ],
        licence: CC_BY,
      },
    ],
  },
];
