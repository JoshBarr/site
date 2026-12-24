import { city } from "../../../city";
import type { FountainRules } from "../landmarks/prepared";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const local = new Intl.DateTimeFormat("en-NZ", {
  timeZone: city.timeZone,
  weekday: "short",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
});

/** Whether its hours have it on at `time` (epoch ms), local time. */
export function scheduled({ hours }: FountainRules, time: number) {
  const parts = Object.fromEntries(
    local.formatToParts(time).map(({ type, value }) => [type, value])
  );

  const day = DAYS.indexOf(parts.weekday);
  const minutes = Number(parts.hour) * 60 + Number(parts.minute);

  return hours[day].some(([from, to]) => minutes >= from && minutes < to);
}

/** Whether a mean wind of `speed` m/s at the observed location trips its sensor. */
export const tooWindy = ({ gustFactor, limit }: FountainRules, speed: number) =>
  speed * gustFactor >= limit;

/** ?fountain=on or off holds it so, whatever its hours and the wind. */
export function forced(): boolean | null {
  const value = new URLSearchParams(location.search).get("fountain");

  return value === "on" ? true : value === "off" ? false : null;
}
