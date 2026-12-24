import { SUBSTATIONS } from "./wellington/power";

export { carried, tried, type Carried } from "./wellington/power";

export const stationCodes: string[] = SUBSTATIONS.map((site) => site.code);
