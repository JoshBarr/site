import { broadmeadowsModels } from "./broadmeadows/models";
import { brooklynModels } from "./brooklyn/models";
import { churtonParkModels } from "./churtonPark/models";
import { croftonDownsModels } from "./croftonDowns/models";
import { glensideModels } from "./glenside/models";
import { hataitaiModels } from "./hataitai/models";
import { highburyModels } from "./highbury/models";
import { islandBayModels } from "./islandBay/models";
import { johnsonvilleModels } from "./johnsonville/models";
import { karoriModels } from "./karori/models";
import { kelburnModels } from "./kelburn/models";
import { khandallahModels } from "./khandallah/models";
import { lyallBayModels } from "./lyallBay/models";
import { maupuiaModels } from "./maupuia/models";
import { moaPointModels } from "./moaPoint/models";
import { mountCookModels } from "./mountCook/models";
import { mountVictoriaModels } from "./mountVictoria/models";
import { newlandsModels } from "./newlands/models";
import { northlandModels } from "./northland/models";
import { owhiroBayModels } from "./owhiroBay/models";
import { paparangiModels } from "./paparangi/models";
import { roseneathModels } from "./roseneath/models";
import { seatounModels } from "./seatoun/models";
import { tawaModels } from "./tawa/models";
import { thorndonModels } from "./thorndon/models";
import { wadestownModels } from "./wadestown/models";
import { wiltonModels } from "./wilton/models";
import type { Monument } from "../monuments/types";

// What's in the suburbs' parks that's only in the one place, and so is modelled
// by hand: a list to a suburb, in <suburb>/models.ts.

/** In order of their suburbs. */
export const SUBURB_MODELS: readonly Monument[] = [
  ...broadmeadowsModels,
  ...brooklynModels,
  ...churtonParkModels,
  ...croftonDownsModels,
  ...glensideModels,
  ...hataitaiModels,
  ...highburyModels,
  ...islandBayModels,
  ...johnsonvilleModels,
  ...karoriModels,
  ...kelburnModels,
  ...khandallahModels,
  ...lyallBayModels,
  ...maupuiaModels,
  ...moaPointModels,
  ...mountCookModels,
  ...mountVictoriaModels,
  ...newlandsModels,
  ...northlandModels,
  ...owhiroBayModels,
  ...paparangiModels,
  ...roseneathModels,
  ...seatounModels,
  ...tawaModels,
  ...thorndonModels,
  ...wadestownModels,
  ...wiltonModels,
];
