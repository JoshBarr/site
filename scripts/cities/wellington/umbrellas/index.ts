import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import type { Monument } from "../monuments/types";
import cleared from "./cleared.json";
import places from "./places.json";
import { ring, umbrella } from "./shape";

// Outdoor umbrellas in gardens and outside cafés, which the council's 2022
// survey took for little buildings, most of them with walls to the ground.
//
// Every block of about their size and shape was looked at in the photos on
// that survey, and in the aerial photos of 2017, 2021 and 2025. These have
// cloth to be seen, or a pole. What isn't one, such as a gazebo or a washing
// line, is still a block. Where each stands, how wide and tall it is and how
// dark are off the survey, so they're all up, as they were then, though few
// were on any one of the other days. How many ribs each has is a guess
// between six and eight.
//
// The terrace at the Begonia House is in ../civic/begoniaTerrace.ts.

/**
 * How far inside its cloth the outline is that its block goes by, m. The bake
 * allows 0.3 m round that, which takes in all of the block. Any more takes
 * pieces of the eaves next door.
 */
const INSET = 0.05;

/** And how far over its top. */
const OVER = 0.15;

/**
 * Each is its place, NZTM, and the drawn ground's height there before it's
 * exaggerated; how high it goes and from its pole to its corners, m; how many
 * of those, and where the first is; how far its cloth falls, m, and its grey.
 */
export const UMBRELLAS = places.map(
  (
    [east, north, height, top, radius, sides, turn, fall, grey],
    i
  ): Pick<Monument, "id" | "name" | "site" | "gone" | "create"> => ({
    id: "umbrella-" + i,
    name: "Umbrella",
    site: [east, north, height],
    gone: [
      {
        outline: ring([0, 0], 0, radius - INSET, sides, turn).map(
          ([x, , z]) => [x, z] as const
        ),
        high: top + OVER,
        dark: true,
      },
    ],
    create() {
      const b = new ModelBuilder();
      umbrella(b, {
        at: [0, 0],
        foot: 0,
        top,
        cloth: grey * 0x010101,
        radius,
        sides,
        turn,
        fall,
        fringe: 0,
      });

      return { solid: b.build() };
    },
  })
);

/**
 * Blocks of that size with nothing to draw in their place: decks, junk, bare
 * ground, a washing line and a trampoline, by the user's word on the photos.
 * Each has its outline about its place, m, and how high it goes.
 */
export const CLEARED = cleared.map(
  ({
    site: [east, north, height],
    top,
    outline,
  }): Pick<Monument, "site" | "gone"> => ({
    site: [east, north, height],
    gone: [
      {
        outline: outline.map(([x, z]) => [x, z] as const),
        high: top + OVER,
        dark: true,
      },
    ],
  })
);
