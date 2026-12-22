import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { sceneNow } from "../clock";
import { floodlitGround } from "../skyglow";
import { nztmToWorld, type TileIndex } from "../terrain/manifest";
import { venueStates } from "./schedule";
import { Stadium, stadiumLit } from "./Stadium";
import { useEvents } from "./useEvents";
import { VENUE_SITES } from "./venues";

// The stadium lit while something's on in it (lib/events.ts): its floodlights
// for a game or a concert. It only shows at night.

/** The stadium's light in the haze, against the city at its brightest. */
const STADIUM_SKYGLOW = 0.8;

/** How lit it is is worked out this often, ms: it comes up over minutes. */
const EVERY = 1_000;

export function Events({ index }: { index: TileIndex }) {
  const events = useEvents();
  const worked = useRef(-Infinity);

  useEffect(() => {
    // Asked again with the new listings.
    worked.current = -Infinity;
  }, [events]);

  useEffect(() => {
    const [e, n] = VENUE_SITES.stadium.centre;
    const [x, z] = nztmToWorld(index.manifest, e, n);

    floodlitGround.value.set(x, z, 0);
  }, [index]);

  useFrame(() => {
    const now = performance.now();

    if (now - worked.current < EVERY) return;
    worked.current = now;

    const stadium = venueStates(events, sceneNow()).get("stadium")?.lit ?? 0;
    stadiumLit.value = stadium;
    floodlitGround.value.z = stadium * STADIUM_SKYGLOW;
  });

  // Off when the layer goes, as it was.
  useEffect(
    () => () => {
      stadiumLit.value = 0;
      floodlitGround.value.z = 0;
    },
    []
  );

  return <Stadium index={index} />;
}
