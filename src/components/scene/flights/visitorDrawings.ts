import type { Family } from "./visitors";

// These are reference links, not runtime assets. Keep them out of the
// flight renderer. The viewer names the source when looking at a variant.
export const examples = {
  high: {
    name: "High wing",
    drawing:
      "https://www.skyservices-flightacademy.com/wp-content/uploads/2020/08/Aircraft_Flight_Manual_b_I-SKYP_Ed2r7.pdf#page=14",
  },
  utility: {
    name: "Utility",
    drawing: "https://doc8643.com/static/img/aircraft/3D/GA8.jpg",
  },
  low: {
    name: "Low wing",
    drawing:
      "https://mikegoulianaviation.com/wp-content/uploads/2022/11/G6-SR22-POH-Equipped-with-Perspective-Avionics-Reissue-A-2020.pdf#page=14",
  },
  sport: {
    name: "Sport",
    drawing:
      "https://static1.squarespace.com/static/55e33900e4b01c33a57ae0cc/t/67e5d45ed491200f44dc12d4/1743115372471/DA40-180-flight-manual.pdf#page=37",
  },
  tandem: {
    name: "Tandem",
    drawing: "https://doc8643.com/static/img/aircraft/3D/TEX2.jpg",
  },
  biplane: {
    name: "Biplane",
    drawing:
      "https://tigermothclub.co.nz/wp-content/uploads/2020/11/burdantiger.pdf#page=7",
  },
  crop: {
    name: "Agricultural",
    drawing: "https://doc8643.com/static/img/aircraft/3D/FU24.jpg",
  },
  glider: {
    name: "Sailplane",
    drawing:
      "https://mgrim.nl/_downloads/asw20l/asw20-flight-manual.pdf#page=46",
  },
  boat: {
    name: "Amphibian",
    drawing: "https://doc8643.com/static/img/aircraft/3D/AGSH.jpg",
  },
  twin: {
    name: "Light twin",
    drawing: "https://www.sealandair.ca/pdf/DA42-POH-r10.pdf#page=41",
  },
  commuter: {
    name: "Commuter",
    drawing:
      "https://www.baaa-acro.com/sites/default/files/2025-08/OB-2152.pdf#page=13",
  },
  business: {
    name: "Business jet",
    drawing:
      "https://tadistributors.com/wp-content/uploads/2016/03/SD-Mustang-Unit-0455-to-TBD-2014-Mar.pdf#page=6",
  },
  airliner: {
    name: "Airliner",
    drawing:
      "https://www.boeing.com/content/dam/boeing/v2/airports/acaps/787.pdf#page=21",
  },
  transport: {
    name: "Transport",
    drawing: "https://doc8643.com/static/img/aircraft/3D/C30J.jpg",
  },
  trainerJet: {
    name: "Jet trainer",
    drawing: "https://doc8643.com/static/img/aircraft/3D/STRK.jpg",
  },
  rotor: {
    name: "Helicopter",
    drawing: "https://www.aviastar.org/foto/mbb-117.gif",
  },
} satisfies Record<Family, { name: string; drawing: string }>;
