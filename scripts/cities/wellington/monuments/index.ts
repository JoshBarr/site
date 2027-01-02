import { akauTangiPoles } from "./akauTangiPoles";
import { ataturkMemorial } from "./ataturkMemorial";
import { australianMemorial } from "./australianMemorial";
import { boatshedSteps } from "./boatshedSteps";
import { byrdMemorial } from "./byrdMemorial";
import { carParkLights } from "./carParkLights";
import { cenotaph } from "./cenotaph";
import { cityToSeaBridge } from "./cityToSeaBridge";
import { denisMcGrathBridge } from "./denisMcGrathBridge";
import { divingPlatform } from "./divingPlatform";
import { frankKittsWall } from "./frankKittsWall";
import { freybergHeadland } from "./freybergHeadland";
import { freybergKiosk } from "./freybergKiosk";
import { freybergShore } from "./freybergShore";
import { freybergWharf } from "./freybergWharf";
import { hawkinsHillRadar } from "./hawkinsHillRadar";
import { kupeStatue } from "./kupeStatue";
import { kumutotoDeck } from "./kumutotoDeck";
import { kumutotoPavilion } from "./kumutotoPavilion";
import { kumutotoStream } from "./kumutotoStream";
import { lagoonFootbridge } from "./lagoonFootbridge";
import { lagoonNorth } from "./lagoonNorth";
import { lagoonSouth } from "./lagoonSouth";
import { lagoonWest } from "./lagoonWest";
import { lobsterLoos } from "./lobsterLoos";
import { masseyMemorial } from "./masseyMemorial";
import { foxgloveWalk } from "./foxgloveWalk";
import { wharfVents } from "./wharfVents";
import { meridianWalk } from "./meridianWalk";
import { odlinsPlaza } from "./odlinsPlaza";
import { orientalWall } from "./orientalWall";
import { pointJerningham } from "./pointJerningham";
import { quayCanopy } from "./quayCanopy";
import { queenVictoria } from "./queenVictoria";
import { seddonMemorial } from "./seddonMemorial";
import { SQUARES } from "../squares";
import { SUBURB_MODELS } from "../suburbs/models";
import { skyBlues } from "./skyBlues";
import { towerOfLight } from "./towerOfLight";
import { tripod } from "./tripod";
import { trubyKingMausoleum } from "./trubyKingMausoleum";
import { tugboat } from "./tugboat";
import type { Monument } from "./types";
import { wahineMast } from "./wahineMast";
import { waterWhirler } from "./waterWhirler";
import { wellingtonSign } from "./wellingtonSign";
import { wellNgtonSign } from "./wellNgtonSign";
import { zephyrometer } from "./zephyrometer";

/** Landmarks that aren't buildings, modelled by hand off photos. */
export const MONUMENTS: readonly Monument[] = [
  cenotaph,
  masseyMemorial,
  wellingtonSign,
  australianMemorial,
  hawkinsHillRadar,
  ataturkMemorial,
  seddonMemorial,
  queenVictoria,
  wahineMast,
  wellNgtonSign,
  divingPlatform,
  tripod,
  kupeStatue,
  akauTangiPoles,
  zephyrometer,
  towerOfLight,
  byrdMemorial,
  trubyKingMausoleum,
  skyBlues,
  quayCanopy,
  carParkLights,
  denisMcGrathBridge,
  waterWhirler,
  ...frankKittsWall,
  lagoonFootbridge,
  lagoonNorth,
  lagoonWest,
  cityToSeaBridge,
  lagoonSouth,
  boatshedSteps,
  odlinsPlaza,
  ...pointJerningham,
  ...orientalWall,
  tugboat,
  kumutotoPavilion,
  ...kumutotoDeck,
  ...kumutotoStream,
  ...meridianWalk,
  foxgloveWalk,
  lobsterLoos,
  ...wharfVents,
  ...freybergShore,
  ...freybergWharf,
  freybergHeadland,
  freybergKiosk,
  ...SQUARES,
  ...SUBURB_MODELS,
];
