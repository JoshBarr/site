import { akauTangiPoles } from "./akauTangiPoles";
import { ataturkMemorial } from "./ataturkMemorial";
import { australianMemorial } from "./australianMemorial";
import { byrdMemorial } from "./byrdMemorial";
import { carParkLights } from "./carParkLights";
import { cenotaph } from "./cenotaph";
import { denisMcGrathBridge } from "./denisMcGrathBridge";
import { divingPlatform } from "./divingPlatform";
import { hawkinsHillRadar } from "./hawkinsHillRadar";
import { kupeStatue } from "./kupeStatue";
import { masseyMemorial } from "./masseyMemorial";
import { quayCanopy } from "./quayCanopy";
import { queenVictoria } from "./queenVictoria";
import { seddonMemorial } from "./seddonMemorial";
import { skyBlues } from "./skyBlues";
import { towerOfLight } from "./towerOfLight";
import { tripod } from "./tripod";
import { trubyKingMausoleum } from "./trubyKingMausoleum";
import type { Monument } from "./types";
import { wahineMast } from "./wahineMast";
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
];
