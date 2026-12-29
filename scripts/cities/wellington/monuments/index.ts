import { akauTangiPoles } from "./akauTangiPoles";
import { ataturkMemorial } from "./ataturkMemorial";
import { australianMemorial } from "./australianMemorial";
import { byrdMemorial } from "./byrdMemorial";
import { cenotaph } from "./cenotaph";
import { divingPlatform } from "./divingPlatform";
import { hawkinsHillRadar } from "./hawkinsHillRadar";
import { kupeStatue } from "./kupeStatue";
import { masseyMemorial } from "./masseyMemorial";
import { queenVictoria } from "./queenVictoria";
import { seddonMemorial } from "./seddonMemorial";
import { skyBlues } from "./skyBlues";
import { solaceInTheWind } from "./solaceInTheWind";
import { towerOfLight } from "./towerOfLight";
import { tripod } from "./tripod";
import { trubyKingMausoleum } from "./trubyKingMausoleum";
import type { Monument } from "./types";
import { wahineMast } from "./wahineMast";
import { wellingtonSign } from "./wellingtonSign";
import { wellNgtonSign } from "./wellNgtonSign";
import { womanOfWords } from "./womanOfWords";
import { zephyrometer } from "./zephyrometer";

/** Landmarks that aren't buildings, modelled by hand off photos. */
export const MONUMENTS: readonly Monument[] = [
  cenotaph,
  masseyMemorial,
  wellingtonSign,
  solaceInTheWind,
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
  womanOfWords,
];
