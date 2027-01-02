import type { Monument } from "../monuments/types";
import { allenBlair } from "./allenBlair";
import { bolgerPark } from "./bolgerPark";
import { boltonGraves } from "./boltonGraves";
import { bunnyStreet } from "./bunnyStreet";
import { cableStreet } from "./cableStreet";
import { cathedralForecourt } from "./cathedralForecourt";
import { cenotaphPlaza } from "./cenotaphPlaza";
import { civicSquare } from "./civicSquare";
import { clydeQuaySundial } from "./clydeQuaySundial";
import { cobblestonePark } from "./cobblestonePark";
import { courtenayEast } from "./courtenayEast";
import { courtenayPlace } from "./courtenayPlace";
import { courtPlaza } from "./courtPlaza";
import { crossingShelters } from "./crossingShelters";
import { cubaMall } from "./cubaMall";
import { dentonPark } from "./dentonPark";
import { formalGarden } from "./formalGarden";
import { farmersLane } from "./farmersLane";
import { fowlerCarPark } from "./fowlerCarPark";
import { fowlerForecourt } from "./fowlerForecourt";
import { garrettStreet } from "./garrettStreet";
import { gloverPark } from "./gloverPark";
import { governmentGrounds } from "./governmentGrounds";
import { greyStreet } from "./greyStreet";
import { hungarianGarden } from "./hungarianGarden";
import { ilottGreen } from "./ilottGreen";
import { kelburnPark } from "./kelburnPark";
import { kentCambridge } from "./kentCambridge";
import { lambtonInterchange } from "./lambtonInterchange";
import { lambtonPlanters } from "./lambtonPlanters";
import { lambtonSculpture } from "./lambtonSculpture";
import { libraryForecourt } from "./libraryForecourt";
import { libraryLawn } from "./libraryLawn";
import { lowerCuba } from "./lowerCuba";
import { masonsLane } from "./masonsLane";
import { midlandPark } from "./midlandPark";
import { mountVictoriaParks } from "./mountVictoriaParks";
import { parliamentForecourt } from "./parliamentForecourt";
import { parliamentLawn } from "./parliamentLawn";
import { pipiteaQuay } from "./pipiteaQuay";
import { plimmerSteps } from "./plimmerSteps";
import { postOfficeSquare } from "./postOfficeSquare";
import { roseGarden } from "./roseGarden";
import { schoolYards } from "./schoolYards";
import { smallBeds } from "./smallBeds";
import { stationSquare } from "./stationSquare";
import { stPetersGarden } from "./stPetersGarden";
import { teAroPark } from "./teAroPark";
import { teWakaPou } from "./teWakaPou";
import { terraceGardens } from "./terraceGardens";
import { thorndonPool } from "./thorndonPool";
import { victoriaPlaza } from "./victoriaPlaza";
import { victoriaStreet } from "./victoriaStreet";
import { volunteersCorner } from "./volunteersCorner";
import { waitangiCarPark } from "./waitangiCarPark";
import { waititiLanding } from "./waititiLanding";
import { woodwardStreet } from "./woodwardStreet";
import { whitmorePlaza } from "./whitmorePlaza";

/** What stands in the squares whose plans are in plans/, modelled by hand. */
export const SQUARES: readonly Monument[] = [
  ...parliamentForecourt,
  ...parliamentLawn,
  ...cenotaphPlaza,
  ...governmentGrounds,
  ...bolgerPark,
  ...libraryForecourt,
  ...cathedralForecourt,
  ...waititiLanding,
  ...crossingShelters,
  ...hungarianGarden,
  ...libraryLawn,
  ...boltonGraves,
  ...roseGarden,
  ...schoolYards,
  ...stationSquare,
  ...lambtonInterchange,
  ...bunnyStreet,
  ...pipiteaQuay,
  ...thorndonPool,
  ...midlandPark,
  ...courtPlaza,
  ...postOfficeSquare,
  ...greyStreet,
  ...plimmerSteps,
  ...woodwardStreet,
  ...lambtonPlanters,
  ...lambtonSculpture,
  ...farmersLane,
  ...masonsLane,
  ...civicSquare,
  ...ilottGreen,
  ...fowlerForecourt,
  ...fowlerCarPark,
  ...victoriaStreet,
  ...dentonPark,
  ...terraceGardens,
  ...kelburnPark,
  ...teAroPark,
  ...cubaMall,
  ...gloverPark,
  ...garrettStreet,
  ...stPetersGarden,
  ...cobblestonePark,
  ...volunteersCorner,
  ...lowerCuba,
  ...victoriaPlaza,
  ...courtenayPlace,
  ...courtenayEast,
  ...allenBlair,
  ...kentCambridge,
  ...cableStreet,
  ...waitangiCarPark,
  ...mountVictoriaParks,
  ...clydeQuaySundial,
  ...formalGarden,
  ...smallBeds,
  ...teWakaPou,
  ...whitmorePlaza,
];
