import type { Kind } from "../../lib/events";

/**
 * The venues the scene lights, by key: their Eventfinda locations, and the
 * names TheSportsDB gives them (it renames them with their sponsors).
 */
export const VENUES = {
  stadium: {
    name: "Hnry Stadium",
    eventfinda: [32926],
    fixtures: ["Hnry Stadium", "Sky Stadium", "Westpac Stadium"],
  },
  basin: {
    name: "Basin Reserve",
    eventfinda: [1810],
    fixtures: ["Basin Reserve"],
  },
  michaelFowler: { name: "Michael Fowler Centre", eventfinda: [912] },
  operaHouse: { name: "The Opera House", eventfinda: [911] },
  stJames: { name: "St James Theatre", eventfinda: [1292] },
  tsbArena: { name: "TSB Arena", eventfinda: [962] },
  shed6: { name: "Shed 6", eventfinda: [2105] },
  takina: { name: "Tākina", eventfinda: [39380] },
  townHall: { name: "Wellington Town Hall", eventfinda: [958] },
  tePapa: { name: "Te Papa", eventfinda: [1066, 14613, 30397, 30700] },
  hannah: { name: "Hannah Playhouse", eventfinda: [16079] },
  circa: { name: "Circa Theatre", eventfinda: [979] },
  bats: { name: "BATS Theatre", eventfinda: [1082] },
  embassy: { name: "Embassy Theatre", eventfinda: [1461] },
  stAndrews: { name: "St Andrew's on the Terrace", eventfinda: [948] },
  cathedral: { name: "Wellington Cathedral of St Paul", eventfinda: [1972] },
  oldStPauls: { name: "Old St Paul's", eventfinda: [4023] },
  sanFran: { name: "San Fran", eventfinda: [1041] },
  meow: { name: "Meow Nui", eventfinda: [41392] },
} satisfies Record<
  string,
  { name: string; eventfinda: number[]; fixtures?: string[] }
>;

/**
 * The Wellington teams whose home games light the stadium or the Basin: a
 * request each, of the free key's 30 a minute.
 */
export const TEAMS = {
  /** Wellington Phoenix, A-League Men. */
  134475: "football",
  /** Wellington Phoenix, A-League Women. */
  144130: "football",
  /** Hurricanes, Super Rugby. */
  136665: "rugby",
  /** Wellington Firebirds, men's cricket. */
  144881: "cricket",
} satisfies Record<number, Kind>;
