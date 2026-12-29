import { vehicles, passengerModel, freightModel } from "./vehicles";
import type { TrafficSpeeds } from "../../../lib/traffic";
import type { TileIndex } from "../terrain/manifest";
import { AT_JUNCTION } from "./alignment";
import { type Carriageway, type OnRoad, type Place, type Roads } from "./roads";
import {
  BIN,
  Bins,
  createBins,
  fillDensity,
  fillSpeeds,
  HEADWAY,
  MIN_GAP,
  Override,
} from "./speeds";

// Traffic on the highways, lane by lane. NZTA gives speeds, not vehicles,
// so these are made up to match: each driver follows the one ahead (the
// intelligent driver model) toward the speed NZTA has for that stretch,
// and between junctions vehicles join from side roads and ramps where
// there are too few for how busy it should be, and leave where there are
// too many. Queues form and clear on their own.

/** Intelligent driver model: comfortable acceleration and braking, m/s². */
const ACCELERATION = 1.1;
const BRAKING = 2;

/** How hard anyone brakes at most, m/s². */
const EMERGENCY = 8;

/**
 * Each car steps independently, faster nearby and slower when distant
 * or hidden (see `Flow.seen`). Between
 * steps it's drawn on at its speed and acceleration (`Flow.drawn`), and
 * where cars meet, each is taken on to the same moment, so a car comes
 * back into view where it would have been. Each has its own phase in the
 * step, so about a third of those seen step each frame at 60 Hz.
 */
const STEP = 1 / 20;
const UNSEEN_STEP = 1 / 4;

/** A frame longer than this is cut short, s, and a car's step to the other. */
const MAX_FRAME = 0.25;
const MAX_STEP = 0.3;

/** Seen or not by the stretch of road, m. */
export const SECTION = 200;

// Zero skips drawing. Both visible levels interpolate every frame.
export const NEAR_TRAFFIC = 1;
export const DISTANT_TRAFFIC = 2;

/** How often cars are stepped, s, seen and unseen: 0 for every frame. */
export interface Pace {
  seen: number;
  unseen: number;
}

/** Drivers aim for the speed this far ahead, m, and a couple of seconds on. */
const LOOKAHEAD = 40;
const LOOKAHEAD_TIME = 2;

/** Lanes are left this far before they end, m. */
const MERGE_AHEAD = 80;

/** Sideways, changing lanes, m/s. */
const LANE_CHANGE = 1.6;

/** Each driver thinks about changing lanes about this often, s. */
const CHANGE_EVERY = 12;

/**
 * Of the traffic in a lane that turns off at a junction, how much takes
 * it: the rest moves over first. Where SH2 leaves SH1, it's SH2's share.
 */
const TAKES_TURN = 0.3;

/** Spawn and despawn in the lane, fading over this many seconds. */
const FADE = 1.2;

/**
 * A road that runs into no other (at the map's edge, or into a junction
 * the scene doesn't draw) is turned off at the end: over this far, m, and
 * as far as there is to stop in.
 */
const END_FADE = 10;

/** How often joining and leaving is decided, s. */
const CONTROL = 0.5;

/** Junctions closer together than this count as one, m. */
const MIN_ZONE = 120;

/** Off by more than this many vehicles, a stretch gains or loses one. */
const TOLERANCE = 0.75;

/** Speeds settle to new readings over this, s, a step this often. */
const SETTLE = 20;
const SETTLE_EVERY = 1 / 4;

/**
 * Buses, from another layer, go where their fixes say, so traffic makes
 * way for them, with some licence: ahead of one going faster than this,
 * m/s, cars in its lanes move over, or turn off (fade out) about this
 * often, s, sooner the longer it's been held up behind them.
 */
const BUS_MOVING = 1;
const MAKE_WAY_EVERY = 8;
const HELD_UP = 8;

/** Ahead of a moving bus, cars make way this far, m, and this many seconds on. */
const MAKE_WAY = 20;
const MAKE_WAY_TIME = 1.5;

/** A bus's sides overlap a lane by more than this, m, before it's in it. */
const IN_LANE = 0.4;

/** A bus not seen in this long, s, is gone. */
const GONE = 2;

export interface Car {
  /** Distance along, m: the front bumper. */
  s: number;
  /** m/s. */
  v: number;
  /** m/s², over its last step. */
  a: number;
  /** When it was last stepped, s on the sim's clock: what `s` and the rest are as of. */
  t: number;
  /** Its offset in the step, 0..1: cars step at different frames. */
  phase: number;
  /** Where its front is now, m along: as of this frame's order (Flow.pos). */
  now: number;
  lane: number;
  /** Front and rear offsets to the right of the road line, in metres. */
  lateral: number;
  rearLateral: number;
  length: number;
  width: number;
  height: number;
  /** Odometer at the last step, continuous across road transfers. */
  travel: number;
  /** Last distant draw list containing this car, across changes of road. */
  distantFrame: number;
  /** Lane held alone until this car next steers, or -1 if straddling. */
  exclusiveLane: number;
  /** Paint, 0..1. */
  tone: number;
  model: number;
  /** Times the stretch's speed this driver goes. */
  keen: number;
  /** Lights come on once the scene's `lights` passes this. */
  switchOn: number;
  /** 0..1: in, or out leaving. */
  fade: number;
  /** Turns off here, m along, fading out. */
  exitAt: number;
  leaving: boolean;
  /** 0..1, for the brake lights. */
  brake: number;
  /**
   * Front to front with the one ahead in its lane, m, over the lanes there:
   * how far apart lights come along the road, lanes merged as they do from
   * afar.
   */
  spacing: number;
  /** Segment it was on, for finding the next. */
  hint: number;
  /** The lane turning off ahead it's decided about, m along, and whether it's taking it. */
  plan: number;
  takes: boolean;
  /** Off this flow at the end of the step: gone, or onto another. */
  off: boolean;
}

/** What a car follows: the car ahead in its lane, or a bus. */
interface Leader {
  /** The front, m along, as of `t`. */
  s: number;
  length: number;
  v: number;
  t: number;
}

/** Where `leader`'s front is at time `t`, on at its speed. */
const frontAt = (leader: Leader, t: number) =>
  leader.s + leader.v * (t - leader.t);

/** Where a car's drawn: on the road it's on, or the one it's running into. */
export interface Drawn {
  travel: number;
  road: Carriageway;
  s: number;
  lateral: number;
  rearLateral: number;
  fade: number;
  /** The road's segment to search from, or -1. */
  hint: number;
}

// Use the same steering model for a simulation step and for the fraction
// of a step drawn between updates. Limit steering by forward travel too,
// so a queued car cannot crab across the road while stopped.
function steer(
  car: Car,
  target: number,
  distance: number,
  dt: number,
  out: Car | Drawn
) {
  const front = car.lateral;
  const gap = target - front;
  const lag = front - car.rearLateral;
  const reach = Math.min(distance * 0.2, LANE_CHANGE * dt);

  if (reach <= 0 || (gap === 0 && lag === 0)) {
    out.lateral = front;
    out.rearLateral = car.rearLateral;

    return;
  }

  // The rear follows the heading joining the bumpers. In road coordinates
  // d(rear)/ds = (front - rear) / length. Integrate the front's linear
  // ramp exactly, including any straight travel after it reaches the lane.
  const change = Math.max(-reach, Math.min(reach, gap));
  const run = distance / car.length;
  const turning = (run * Math.abs(change)) / reach;

  const remaining =
    lag * Math.exp(-run) +
    (turning > 0
      ? change * (-Math.expm1(-turning) / turning) * Math.exp(turning - run)
      : 0);

  out.lateral = Math.abs(gap) <= reach ? target : front + change;
  out.rearLateral =
    Math.abs(remaining) < 0.0001 ? out.lateral : out.lateral - remaining;
}

export function placeBumpers(
  drawn: Drawn,
  length: number,
  front: Place,
  back: Place
) {
  const { road, s, lateral, rearLateral } = drawn;
  const hint = road.placeAt(s, lateral, front, drawn.hint);
  const rear = s - length;
  road.placeAt(rear, rearLateral, back, hint);

  // placeAt clamps to the first point. Extend the entry tangent until the
  // entire vehicle has crossed the start of the carriageway.
  if (rear < 0) {
    const t = rear / (road.s[1] || 1);
    back.x += (road.x[1] - road.x[0]) * t;
    back.y += (road.y[1] - road.y[0]) * t;
    back.z += (road.z[1] - road.z[0]) * t;
  }

  return hint;
}

/** A bus or pending merge, from its lowest lane to its highest. */
interface Block extends Leader {
  transfer?: boolean;
  lo: number;
  hi: number;
  /** How fast its run takes it, m/s, and how far it's been held back, m. */
  speed: number;
  held: number;
}

/** A bus, or anything else driven elsewhere, sharing the road. */
export interface RoadUser {
  id: string;
  /** Its middle, in world space. */
  x: number;
  y: number;
  z: number;
  /** Which way it faces, a unit vector on the ground. */
  dx: number;
  dz: number;
  length: number;
  width: number;
  /** How fast it wants to go, m/s, and how far it's been held back, m. */
  speed: number;
  held: number;
}

/**
 * Where a carriageway gains or loses lanes. Lanes count from the kerb, so
 * at a junction they come and go on the left (a lane that's an off-ramp,
 * or an on-ramp that carries on as one); elsewhere, on the right.
 */
interface LaneChange {
  s: number;
  /** Lanes gained, or lost if negative. */
  delta: number;
  left: boolean;
  /** Lanes after. */
  lanes: number;
}

interface Zone {
  s0: number;
  s1: number;
  /** Traffic can join at its start, and leave at its end. */
  joins: boolean;
  leaves: boolean;
  count: number;
}

/** A car's spacing with no one ahead, m: finite, for the GPU. */
const NO_ONE_AHEAD = 1e4;

const random = (a: number, b: number) => a + Math.random() * (b - a);

/** Greys cars come in: white and silver mostly, then darker. */
const PAINT = [0.86, 0.86, 0.8, 0.66, 0.62, 0.5, 0.4, 0.22, 0.16, 0.08];

function makeCar(town: boolean): Car {
  const truck = Math.random() < (town ? 0.03 : 0.07);

  const model = truck
    ? freightModel(Math.random())
    : passengerModel(Math.random());

  const { length, width, height } = vehicles[model];

  return {
    s: 0,
    v: 0,
    a: 0,
    t: 0,
    now: 0,
    phase: Math.random(),
    lane: 0,
    lateral: 0,
    rearLateral: 0,
    length,
    width,
    height,
    travel: 0,
    distantFrame: -1,
    exclusiveLane: -1,
    tone: truck
      ? random(0.7, 0.9)
      : PAINT[Math.floor(Math.random() * PAINT.length)],
    model,
    // A platoon goes at its slowest driver's pace, so most are keener.
    keen: truck ? random(0.9, 0.98) : random(0.97, 1.1),
    switchOn: random(0, 0.7),
    fade: 1,
    exitAt: Infinity,
    leaving: false,
    brake: 0,
    spacing: NO_ONE_AHEAD,
    hint: -1,
    plan: NaN,
    takes: false,
    off: false,
  };
}

/** Cars `first` up to `last`, front first. */
interface Range {
  first: number;
  last: number;
}

const NO_RANGES: readonly Range[] = [];

/** One carriageway's traffic. */
class Flow {
  readonly road: Carriageway;
  readonly bins: Bins;
  /** Front first. */
  cars: Car[] = [];
  /** Speed now, and what it's settling to, m/s by bin. */
  readonly speed: Float32Array;
  readonly target: Float32Array;
  /** Vehicles a metre in each lane, by bin. */
  readonly density: Float32Array;
  /** Times `speed` drivers want to go, by bin: more in a queue. */
  readonly eager: Float32Array;
  readonly zones: Zone[];
  readonly changes: LaneChange[] = [];
  /**
   * Where traffic turns off onto other carriageways, and how much: in the
   * lanes that leave there, or (`byLane` false) a share of the left two.
   */
  readonly diverges: {
    s: number;
    into: Flow;
    share: number;
    byLane: boolean;
  }[] = [];
  /** The carriageway this one runs into at its end. */
  into?: { flow: Flow; s: number };
  /** Whether traffic starts on it from another, not from nowhere. */
  fed = false;
  /** Buses in it, front first: those shared since the last step. */
  blocks: Block[] = [];
  /** The car last passed in each lane, or a bus: ahead of the next one there. */
  readonly leaders: (Leader | null)[];
  /** The sim's clock, s: now, for cars stepped before it. */
  clock = 0;
  /**
   * Per SECTION metres, 0 hidden, 1 nearby or 2 distant. Both visible
   * levels interpolate every frame. Distant drivers use the slower step.
   */
  readonly seen: Uint8Array;
  /** Per lane: how far behind the last car the next starts, m. */
  private readonly spacing: number[];

  constructor(road: Carriageway, roads: Roads, index: TileIndex) {
    this.road = road;
    this.leaders = Array.from({ length: road.maxLanes }, () => null);
    this.seen = new Uint8Array(
      Math.max(Math.ceil(road.length / SECTION), 1)
    ).fill(NEAR_TRAFFIC);
    this.bins = createBins(road, index);
    this.speed = new Float32Array(this.bins.count);
    this.target = new Float32Array(this.bins.count);
    this.density = new Float32Array(this.bins.count);
    this.eager = new Float32Array(this.bins.count).fill(1);
    this.spacing = Array.from({ length: road.maxLanes }, () => 0);

    const { joins, leaves } = roads.junction;
    const marks = [{ s: 0, kind: joins }, ...road.junctions];
    const zones: Zone[] = [];
    marks.forEach((mark, k) => {
      const end = marks[k + 1] ?? { s: road.length, kind: leaves };
      const last = zones[zones.length - 1];

      if (last && mark.s - last.s0 < MIN_ZONE) {
        last.s1 = end.s;
        last.leaves = (end.kind & leaves) !== 0;
      } else {
        zones.push({
          s0: mark.s,
          s1: end.s,
          joins: (mark.kind & joins) !== 0,
          leaves: (end.kind & leaves) !== 0,
          count: 0,
        });
      }
    });
    this.zones = zones;

    for (let i = 1; i < road.count - 1; i++) {
      const delta = road.lanes[i] - road.lanes[i - 1];

      if (!delta) continue;
      const s = road.s[i];
      const left = road.joinsLeft(i);
      this.changes.push({ s, delta, left, lanes: road.lanes[i] });
    }
  }

  /** The index of the first lane change after `s`. */
  changeAfter(s: number) {
    const changes = this.changes;
    let lo = 0;
    let hi = changes.length;

    while (lo < hi) {
      const mid = (lo + hi) >> 1;

      if (changes[mid].s <= s) lo = mid + 1;
      else hi = mid;
    }

    return lo;
  }

  /**
   * A lane turning off ahead of `s` within `reach` that `lane` is in;
   * `from`, changeAfter(s) if it's known.
   */
  turnAhead(
    s: number,
    lane: number,
    reach: number,
    from = this.changeAfter(s)
  ) {
    for (let k = from; k < this.changes.length; k++) {
      const change = this.changes[k];

      if (change.s > s + reach) break;

      if (change.left && change.delta < 0 && lane < -change.delta) {
        return change;
      }
    }

    return null;
  }

  /** How likely traffic in a lane turning off at `change` takes it. */
  takesAt(change: LaneChange) {
    const d = this.diverges.find(
      (d) => d.byLane && Math.abs(d.s - change.s) < AT_JUNCTION
    );

    if (!d) return TAKES_TURN;

    return Math.min(
      (d.share * (change.lanes - change.delta)) / -change.delta,
      1
    );
  }

  /** Past any lanes added on the left just ahead of `s`, for joining there. */
  pastAdded(s: number) {
    for (let k = this.changeAfter(s); k < this.changes.length; k++) {
      const change = this.changes[k];

      if (change.s > s + AT_JUNCTION * 1.5) break;

      if (change.left && change.delta > 0) s = change.s + 0.5;
    }

    return s;
  }

  private bin(s: number) {
    return Math.min(Math.max(Math.floor(s / BIN), 0), this.bins.count - 1);
  }

  speedAt(s: number) {
    return this.speed[this.bin(s)];
  }

  /** How fast drivers want to go at `s`, m/s. */
  wantedAt(s: number) {
    const b = this.bin(s);

    return this.speed[b] * this.eager[b];
  }

  lanesAt(s: number) {
    return this.bins.lanes[this.bin(s)];
  }

  isTown(s: number) {
    return this.bins.town[this.bin(s)] === 1;
  }

  /**
   * Where `lane` next ends on the right, from `s` up to `reach` on; else
   * Infinity. (Lanes ending on the left turn off.)
   */
  laneEnd(s: number, lane: number, reach: number, from = this.changeAfter(s)) {
    for (let k = from; k < this.changes.length; k++) {
      const change = this.changes[k];

      if (change.s > s + reach) break;

      if (!change.left && change.lanes <= lane) return change.s;
    }

    return Infinity;
  }

  /** Vehicles there should be from s0 to s1, all lanes. */
  expected(s0: number, s1: number) {
    let sum = 0;

    for (let b = this.bin(s0); b <= this.bin(s1); b++) {
      const overlap = Math.min(s1, (b + 1) * BIN) - Math.max(s0, b * BIN);

      if (overlap > 0) sum += this.density[b] * this.bins.lanes[b] * overlap;
    }

    return sum;
  }

  /** Where `car`'s front is now, on at its speed since it was stepped. */
  pos(car: Leader) {
    return frontAt(car, this.clock);
  }

  /** The stretch `s` is in, for `seen`. */
  section(s: number) {
    return Math.min(Math.max(Math.floor(s / SECTION), 0), this.seen.length - 1);
  }

  /**
   * Into `out`, where `car` is drawn now: on from its last step at its
   * speed and acceleration, easing across and fading as it was.
   */
  drawn(car: Car, out: Drawn) {
    const { road } = this;
    const age = this.clock - car.t;
    const v = car.v + car.a * age;

    let s =
      v < 0
        ? car.s - (car.v * car.v) / (2 * car.a)
        : car.s + ((car.v + v) / 2) * age;

    // Don't extrapolate through a junction before its gap is confirmed.
    if (this.into && !car.leaving) s = Math.min(s, road.length);
    const hint = car.hint < 0 ? road.locate(car.s) : car.hint;
    const centre = road.laneCentre(hint, car.lane);
    steer(car, centre, s - car.s, age, out);
    out.fade = car.leaving
      ? car.fade - age / FADE
      : Math.min(car.fade + age / FADE, 1);

    out.travel = car.travel + (s - car.s);
    out.road = road;
    out.hint = hint;

    out.s = s;
  }

  /** The index of the first car at or behind `s`, now. */
  indexAt(s: number) {
    const cars = this.cars;
    let lo = 0;
    let hi = cars.length;

    while (lo < hi) {
      const mid = (lo + hi) >> 1;

      if (this.pos(cars[mid]) > s) lo = mid + 1;
      else hi = mid;
    }

    return lo;
  }

  // Cars are already front first for following. Seek once at each end of
  // a visible run instead of testing every car on a multi-kilometre road.
  // Most roads are out of view, and those needn't make a generator.
  visibleRanges(level: number): Iterable<Range> {
    return this.cars.length && this.seen.includes(level)
      ? this.runsAt(level)
      : NO_RANGES;
  }

  private *runsAt(level: number): Generator<Range> {
    const { seen, cars } = this;

    // Allow a car to travel beyond the near boundary between distant
    // snapshots. The renderer skips cars already in the distant batch.
    const pad = level === NEAR_TRAFFIC ? 10 : 0;

    for (let end = seen.length; end > 0;) {
      if (seen[end - 1] !== level) {
        end--;
        continue;
      }

      let start = end - 1;

      while (start && seen[start - 1] === level) start--;
      const first = end === seen.length ? 0 : this.indexAt(end * SECTION + pad);

      const last =
        start === 0 ? cars.length : this.indexAt(start * SECTION - pad);

      if (first < last) yield { first, last };
      end = start;
    }
  }

  // A turn reserves its destination immediately, but the old lane stays
  // occupied until the entire chassis, including a long trailer, clears it.
  occupies(car: Car, lane: number) {
    if (car.lane === lane) return true;
    const i = car.hint < 0 ? this.road.locate(car.s) : car.hint;

    if (lane >= this.road.lanes[i]) return false;
    const centre = this.road.laneCentre(i, lane);
    const half = (this.road.laneWidth[i] + car.width) / 2;

    return (
      Math.min(car.lateral, car.rearLateral) < centre + half &&
      Math.max(car.lateral, car.rearLateral) > centre - half
    );
  }

  /**
   * `car` is the one the next in its lane follows, and in any others it's
   * across. `stepped`, whether it's just been, or is where it was going.
   */
  reserve(car: Car, stepped: boolean) {
    const { road, leaders } = this;
    const lane = car.lane;
    const old = leaders[lane];
    const rear = (stepped ? car.s : car.now) - car.length;

    if (!old || rear < this.pos(old) - old.length) leaders[lane] = car;

    // Between steps the chassis and its road sample are unchanged.
    // A bus may still force a change of lane before the next step.
    if (leaders.length === 1 || (!stepped && car.exclusiveLane === lane))
      return;
    const i = car.hint;

    if (
      i >= 0 &&
      car.lateral === car.rearLateral &&
      lane < road.lanes[i] &&
      road.lanes[i] === road.pavedLanes[i] &&
      car.width <= road.laneWidth[i] &&
      car.lateral === road.laneCentre(i, lane)
    ) {
      car.exclusiveLane = lane;

      return;
    }

    car.exclusiveLane = -1;

    for (let k = 0; k < leaders.length; k++) {
      if (k === lane || !this.occupies(car, k)) continue;
      const other = leaders[k];

      if (!other || rear < this.pos(other) - other.length) leaders[k] = car;
    }
  }

  /** The nearest cars ahead of and behind `s` in `lane`, but `skip`. */
  neighbours(s: number, lane: number, skip?: Car) {
    const cars = this.cars;
    const at = this.indexAt(s);
    let ahead: Car | null = null;
    let behind: Car | null = null;

    for (let i = at - 1; i >= 0 && i >= at - 60; i--) {
      if (cars[i] !== skip && !cars[i].off && this.occupies(cars[i], lane)) {
        ahead = cars[i];
        break;
      }
    }

    for (let i = at; i < cars.length && i < at + 60; i++) {
      if (cars[i] !== skip && !cars[i].off && this.occupies(cars[i], lane)) {
        behind = cars[i];
        break;
      }
    }

    return { ahead, behind };
  }

  /**
   * Whether `car` has room in `lane` where it is, at its speed: with gaps
   * cut to `slack` of what's comfortable, for a lane that's ending.
   */
  fits(car: Car, lane: number, skip?: Car, slack = 1, at = this.pos(car)) {
    const { ahead, behind } = this.neighbours(at, lane, skip);
    const gapAhead = ahead ? this.pos(ahead) - ahead.length - at : Infinity;
    const gapBehind = behind ? at - car.length - this.pos(behind) : Infinity;

    if (
      gapAhead <= (MIN_GAP + car.v * 0.6) * slack ||
      gapBehind <= (MIN_GAP + (behind?.v ?? 0) * 0.6) * slack
    ) {
      return false;
    }

    // Nor in front of a bus, where it'd only have to make way again.
    for (const block of this.blocks) {
      if (lane < block.lo || lane > block.hi) continue;
      const toBus = block.s - block.length - at;
      const fromBus = at - car.length - block.s;

      if (toBus < 0 && fromBus < 0) return false;

      if (toBus >= 0 && toBus <= (MIN_GAP + car.v * 0.6) * slack) return false;

      if (
        fromBus >= 0 &&
        fromBus <=
          MIN_GAP + block.speed * (block.transfer ? 0.6 : MAKE_WAY_TIME)
      ) {
        return false;
      }
    }

    return true;
  }

  /**
   * Room ahead of `front` in lanes `lo` to `hi`, m: to the back of the
   * nearest car there that isn't leaving or (being in the way already)
   * making way.
   */
  room(front: number, lo: number, hi: number) {
    const cars = this.cars;

    for (let i = this.indexAt(front) - 1, n = 0; i >= 0 && n < 60; i--, n++) {
      const car = cars[i];

      if (car.lane < lo || car.lane > hi || car.leaving) continue;
      const gap = this.pos(car) - car.length - front;

      if (gap >= -0.5) return gap;
    }

    return Infinity;
  }

  /** Puts a car in, in order. */
  insert(car: Car) {
    const cars = this.cars;
    const at = this.pos(car);
    let i = cars.length;
    cars.push(car);

    while (i > 0 && this.pos(cars[i - 1]) < at) {
      cars[i] = cars[i - 1];
      i--;
    }

    cars[i] = car;
  }

  /** A new car starting at `s` in `lane`. */
  private start(s: number, lane: number) {
    const car = makeCar(this.isTown(s));
    car.s = s;
    car.t = this.clock;
    car.lane = lane;
    car.v = this.speedAt(s) * car.keen;
    car.hint = this.road.locate(s);
    car.lateral = this.road.laneCentre(car.hint, lane);
    car.rearLateral = car.lateral;

    return car;
  }

  /**
   * Fills the road as busy as it should be at the speeds it has, with up
   * to `budget` cars. Returns how many.
   */
  fill(budget: number) {
    const cars: Car[] = [];

    for (let lane = 0; lane < this.road.maxLanes; lane++) {
      let s = this.road.length - random(0, 30);

      while (s > 0 && cars.length < budget) {
        if (this.lanesAt(s) <= lane) {
          s -= BIN;
          continue;
        }

        const car = this.start(s, lane);
        cars.push(car);
        const k = this.density[this.bin(s)];
        s -= Math.max(
          random(0.7, 1.3) / Math.max(k, 1e-4),
          car.length + MIN_GAP
        );
      }
    }

    this.cars = cars.sort((a, b) => b.s - a.s);

    return cars.length;
  }

  /** A new car joining at `s`, if there's room for one. */
  join(at: number) {
    const s = this.pastAdded(at);
    const lanes = this.lanesAt(s);
    const car = this.start(s, 0);

    for (let lane = 0; lane < lanes; lane++) {
      car.lane = lane;

      if (!this.fits(car, lane)) continue;
      const { ahead } = this.neighbours(s, lane);

      if (ahead) car.v = Math.min(car.v, ahead.v + 1);
      car.lateral = this.road.laneCentre(car.hint, lane);
      car.rearLateral = car.lateral;
      car.fade = 0;
      this.insert(car);

      return true;
    }

    return false;
  }

  /** New traffic onto the start of the road, lane by lane, as busy as it should be. */
  feed(rearmost: (Leader | null)[]) {
    for (let lane = 0; lane < this.lanesAt(0); lane++) {
      const last = rearmost[lane];

      if (!this.spacing[lane]) {
        const k = this.density[0];
        this.spacing[lane] =
          Math.max(1 / Math.max(k, 1e-4), 7) * random(0.6, 1.4);
      }

      const room = last ? this.pos(last) - last.length : Infinity;

      if (room > this.spacing[lane]) {
        const car = this.start(0, lane);

        if (last) car.v = Math.min(car.v, last.v + 2);
        car.fade = 0;
        this.cars.push(car);
        this.spacing[lane] = 0;
      }
    }
  }
}

/** Traffic on every carriageway, stepped each frame. */
export class Traffic {
  readonly flows: Flow[];
  private readonly maxCars: number;
  private sinceControl = 0;
  private sinceSettle = 0;
  private filled = false;
  readonly roads: Roads;
  /** Seconds stepped, for how fast buses go. */
  private clock = 0;
  /** Buses seen: on which flow, where and how fast, and when. */
  private readonly users = new Map<
    string,
    { flow: Flow; s: number; v: number; t: number }
  >();
  private readonly at: OnRoad = { carriageway: 0, s: 0, lateral: 0, i: 0 };
  private readonly pace: Pace;

  constructor(
    roads: Roads,
    index: TileIndex,
    maxCars: number,
    pace: Pace = { seen: STEP, unseen: UNSEEN_STEP }
  ) {
    this.roads = roads;
    this.maxCars = maxCars;
    this.pace = pace;
    this.flows = roads.carriageways.map((c) => new Flow(c, roads, index));
    const byName = new Map(this.flows.map((f) => [f.road.name, f]));

    for (const flow of this.flows) {
      const { into, from } = flow.road;

      if (into) flow.into = { flow: byName.get(into.name)!, s: into.s };

      if (from) {
        const parent = byName.get(from.name)!;
        parent.diverges.push({
          s: from.s,
          into: flow,
          share: 0.5,
          byLane: parent.changes.some(
            (c) => c.left && c.delta < 0 && Math.abs(c.s - from.s) < AT_JUNCTION
          ),
        });
        flow.fed = true;
      }
    }
  }

  get count() {
    return this.flows.reduce((n, f) => n + f.cars.length, 0);
  }

  /**
   * Fills the roads afresh with the next conditions, rather than settling
   * to them: for when the scene's clock jumps, and the roads should be as
   * busy as they were then, not as they were a moment ago.
   */
  refill() {
    this.filled = false;
  }

  /**
   * New speeds, from NZTA or forced, at the scene's time of day, on a
   * public holiday if it's one of `holidays`. The first fills the roads;
   * after that, traffic settles to them.
   */
  setConditions(
    speeds: TrafficSpeeds | null,
    override: Override,
    date: Date,
    holidays: ReadonlySet<string> | null = null
  ) {
    for (const flow of this.flows) {
      fillSpeeds(flow.road, flow.bins, speeds, override, flow.target);

      if (!this.filled) flow.speed.set(flow.target);
      fillDensity(
        flow.bins,
        flow.target,
        date,
        holidays,
        flow.density,
        flow.eager
      );
    }

    // Where SH2 leaves SH1, as many turn off as SH2 should carry.
    for (const flow of this.flows) {
      for (const d of flow.diverges) {
        const s = Math.max(d.s - 2 * BIN, 0);
        const before = flow.expected(s, s + BIN) * flow.speedAt(s);
        const after = d.into.expected(0, BIN) * d.into.speedAt(0);
        d.share = Math.min(
          Math.max(after / Math.max(before, 1e-6), 0.15),
          0.85
        );
      }
    }

    if (!this.filled) {
      this.filled = true;
      let budget = this.maxCars;

      for (const flow of this.flows) budget -= flow.fill(budget);
    }
  }

  /**
   * On by `frame`, s: each car that's due a step (see STEP) is stepped to
   * now, the rest left where they were as of their last.
   */
  step(frame: number) {
    if (!this.filled) return;
    const dt = Math.min(frame, MAX_FRAME);
    this.clock += dt;
    this.sinceControl += dt;
    this.sinceSettle += dt;

    // Speeds settle over SETTLE (20 s): a few times a second will do, not
    // every bin of every road every frame.
    const settle =
      this.sinceSettle >= SETTLE_EVERY
        ? Math.min(this.sinceSettle / SETTLE, 1)
        : 0;

    if (settle) this.sinceSettle = 0;

    for (const flow of this.flows) {
      flow.clock = this.clock;
      flow.blocks.sort((a, b) => b.s - a.s);

      if (!settle) continue;
      const { speed, target } = flow;

      for (let b = 0; b < speed.length; b++) {
        speed[b] += (target[b] - speed[b]) * settle;
      }
    }

    const moving: [Flow, Car][] = [];

    for (const flow of this.flows) this.drive(flow, moving);

    for (const [flow, car] of moving) {
      car.off = false;
      flow.insert(car);
    }

    for (const flow of this.flows) flow.blocks.length = 0;

    for (const [id, seen] of this.users) {
      if (this.clock - seen.t > GONE) this.users.delete(id);
    }

    if (this.sinceControl >= CONTROL) {
      this.sinceControl = 0;
      let room = this.maxCars - this.count;

      for (const flow of this.flows) room -= this.control(flow, room);
    }
  }

  /**
   * A bus where `user` says, in the lanes of a carriageway it's on (if
   * any) until the next step: traffic follows it, and makes way ahead of
   * it. Returns how far back it should go, m, to keep `gap` behind the car
   * ahead of it; it's taken to.
   */
  share(user: RoadUser, gap: number) {
    const at = this.at;

    if (
      !this.filled ||
      !this.roads.find(user.x, user.y, user.z, user.dx, user.dz, at)
    ) {
      return 0;
    }

    const flow = this.flows[at.carriageway];
    const { road } = flow;
    const kerb = road.kerbAt(at.i);
    const width = road.laneWidth[at.i];
    const lanes = road.lanes[at.i];
    const half = user.width / 2 - IN_LANE;
    const lo = Math.max(Math.floor((at.lateral - half - kerb) / width), 0);

    const hi = Math.min(
      Math.floor((at.lateral + half - kerb) / width),
      lanes - 1
    );

    if (lo > hi) return 0;
    const ahead = at.s + user.length / 2;
    const back = Math.max(gap - flow.room(ahead, lo, hi), 0);
    const front = ahead - back;

    let seen = this.users.get(user.id);

    if (!seen || seen.flow !== flow || Math.abs(front - seen.s) > 50) {
      seen = { flow, s: front, v: user.speed, t: this.clock };
      this.users.set(user.id, seen);
    } else if (this.clock > seen.t) {
      const v = Math.max((front - seen.s) / (this.clock - seen.t), 0);
      seen.v += (v - seen.v) * 0.3;
      seen.s = front;
      seen.t = this.clock;
    }

    flow.blocks.push({
      s: front,
      length: user.length,
      v: seen.v,
      t: this.clock,
      lo,
      hi,
      speed: user.speed,
      held: user.held + back,
    });

    return back;
  }

  /** Whether `car`, its front `car.now` along `flow`, is due a step. */
  private due(flow: Flow, car: Car) {
    const every =
      flow.seen[flow.section(car.now)] === NEAR_TRAFFIC
        ? this.pace.seen
        : this.pace.unseen;

    return (
      every <= 0 ||
      Math.floor(this.clock / every + car.phase) >
        Math.floor(car.t / every + car.phase)
    );
  }

  /**
   * Each car on `flow` that's due a step follows the one ahead in its
   * lane, from when it was last stepped to now. Cars onto other
   * carriageways go into `moving`.
   */
  private drive(flow: Flow, moving: [Flow, Car][]) {
    const { road, clock } = flow;
    const cars = flow.cars;

    // Keep front-first order, where each is now: cars only pass each other
    // in other lanes.
    // Where each is now, worked out once a frame here, for the loop too.
    let now = cars.length ? flow.pos(cars[0]) : 0;

    if (cars.length) cars[0].now = now;

    for (let i = 1; i < cars.length; i++) {
      const car = cars[i];
      const at = (car.now = flow.pos(car));
      let j = i;

      while (j > 0 && cars[j - 1].now < at) {
        cars[j] = cars[j - 1];
        j--;
      }

      cars[j] = car;
    }

    const leaders = flow.leaders.fill(null);

    const { blocks } = flow;
    /** Buses passed: those with fronts ahead of the car now. */
    let passed = 0;
    let dropped = false;

    for (const car of cars) {
      now = car.now;

      while (passed < blocks.length && blocks[passed].s >= now) {
        const block = blocks[passed++];

        for (let lane = block.lo; lane <= block.hi; lane++) {
          leaders[lane] = block;
        }
      }

      const dt = Math.min(clock - car.t, MAX_STEP);

      if (dt <= 0 || !this.due(flow, car)) {
        // A bus can appear anywhere between this driver's staggered
        // updates. Resolve an overlap immediately, without advancing time.
        if (blocks.length && !car.leaving) this.makeWay(flow, car, now, 0);

        flow.reserve(car, false);
        continue;
      }

      if (blocks.length && !car.leaving) this.makeWay(flow, car, now, dt);

      const lanesHere =
        road.lanes[car.hint < 0 ? road.locate(car.s) : car.hint];

      if (car.lane >= lanesHere) car.lane = Math.max(lanesHere - 1, 0);
      // The lane changes from here on, found once.
      const ahead0 = flow.changeAfter(car.s);
      const end = flow.laneEnd(car.s, car.lane, MERGE_AHEAD, ahead0);
      const turn = flow.turnAhead(car.s, car.lane, MERGE_AHEAD, ahead0);

      if (turn && turn.s !== car.plan) {
        car.plan = turn.s;
        car.takes = Math.random() < flow.takesAt(turn);
      }

      if (end < Infinity && car.lane > 0) {
        // Its lane's ending: over when there's room, taking less as it
        // runs out, as drivers zip in.
        const slack = Math.min(Math.max((end - car.s) / MERGE_AHEAD, 0.15), 1);

        if (flow.fits(car, car.lane - 1, car, slack)) car.lane--;
      } else if (turn && !car.takes) {
        // Its lane turns off, and it isn't: over to the right.
        const slack = Math.min(
          Math.max((turn.s - car.s) / MERGE_AHEAD, 0.15),
          1
        );

        if (flow.fits(car, car.lane + 1, car, slack)) car.lane++;
      } else if (Math.random() < dt / CHANGE_EVERY) {
        this.considerChange(flow, car, leaders);
      }

      let leader = leaders[car.lane];

      for (let lane = 0; lane < leaders.length; lane++) {
        const other = leaders[lane];

        if (!other || other === leader || !flow.occupies(car, lane)) continue;

        if (
          !leader ||
          flow.pos(other) - other.length < flow.pos(leader) - leader.length
        )
          leader = other;
      }

      const ahead = car.s + LOOKAHEAD + car.v * LOOKAHEAD_TIME;

      const v0 = Math.max(
        Math.min(flow.wantedAt(car.s), flow.wantedAt(ahead)) * car.keen,
        0.5
      );

      // The one ahead as it was when this one was last stepped.
      const lead = leader ? frontAt(leader, car.t) : Infinity;
      let gap = leader ? lead - leader.length - car.s : Infinity;

      car.spacing = leader
        ? (lead - car.s) / Math.max(lanesHere, 1)
        : NO_ONE_AHEAD;

      // Still in a lane that's ending, with no room to leave it: stop short.
      let stop = flow.laneEnd(car.s, car.lane, MERGE_AHEAD, ahead0);
      const merge = flow.into;

      if (
        merge &&
        !car.leaving &&
        road.length - car.s < MERGE_AHEAD &&
        !merge.flow.fits(
          car,
          0,
          undefined,
          0.5,
          merge.flow.pastAdded(merge.s + Math.max(0, now - road.length))
        )
      ) {
        stop = Math.min(stop, road.length);
      }

      // A left lane either exits or merges. If neither gap is open,
      // queue before the split instead of renumbering into an occupied lane.
      if (turn && !car.leaving && car.lane < -turn.delta) {
        const exit = flow.diverges.find(
          (d) => d.byLane && Math.abs(d.s - turn.s) < AT_JUNCTION
        );

        if (
          !car.takes ||
          (exit &&
            !exit.into.fits(
              car,
              Math.min(car.lane, exit.into.lanesAt(0) - 1),
              undefined,
              0.5,
              Math.max(0, now - exit.s)
            ))
        )
          stop = Math.min(stop, turn.s);
      }

      if (stop < Infinity) gap = Math.min(gap, stop - 3 - car.s);
      const dv = leader ? car.v - leader.v : 0;

      const wanted =
        MIN_GAP +
        Math.max(
          0,
          car.v * HEADWAY +
            (car.v * dv) / (2 * Math.sqrt(ACCELERATION * BRAKING))
        );

      let a =
        gap > 0.1
          ? ACCELERATION * (1 - (car.v / v0) ** 4 - (wanted / gap) ** 2)
          : -EMERGENCY;

      a = Math.min(Math.max(a, -EMERGENCY), ACCELERATION);
      car.a = a;
      const before = car.s;
      const v = car.v + a * dt;

      // At constant acceleration over the step (the ballistic update),
      // stopping where it stops: steady at a quarter second, unseen.
      if (v < 0) {
        car.s -= (car.v * car.v) / (2 * a);
        car.v = 0;
      } else {
        car.s += ((car.v + v) / 2) * dt;
        car.v = v;
      }

      // Never into the one ahead, where it'll be now.
      if (leader) {
        const limit = frontAt(leader, clock) - leader.length - MIN_GAP / 4;

        if (car.s > limit) {
          car.s = Math.max(limit, before);
          car.v = Math.min(car.v, leader.v);
        }
      }

      if (car.s >= stop) {
        car.s = Math.max(before, stop - 0.1);
        car.v = 0;
      }

      car.travel += car.s - before;
      car.t = clock;
      const braking = a < -0.6 || car.v < 1.5 ? 1 : 0;
      car.brake += (braking - car.brake) * Math.min(dt * 4, 1);

      car.hint = road.locate(car.s, car.hint);
      steer(car, road.laneCentre(car.hint, car.lane), car.s - before, dt, car);

      if (car.leaving) {
        car.fade -= dt / FADE;
      } else {
        car.fade = Math.min(car.fade + dt / FADE, 1);

        if (car.s >= car.exitAt) car.leaving = true;
      }

      if (car.leaving && car.fade <= 0) {
        car.off = dropped = true;
        continue;
      }

      // Past a change in lanes: renumbered, or off with the lane.
      for (let k = ahead0; k < flow.changes.length; k++) {
        const change = flow.changes[k];

        if (change.s > car.s) break;

        if (!change.left) {
          // Still in a lane that's ended on the right: in, regardless.
          if (car.lane >= change.lanes) car.lane = change.lanes - 1;
        } else if (
          change.delta > 0 ||
          car.lane >= -change.delta ||
          !(car.plan === change.s && car.takes)
        ) {
          // Those not turning off, renumbered (squeezing in if need be).
          car.lane = Math.max(car.lane + change.delta, 0);
        } else if (!car.leaving) {
          // Its lane turns off here: onto the road it goes to, if any.
          const d = flow.diverges.find(
            (d) => d.byLane && Math.abs(d.s - change.s) < AT_JUNCTION
          );

          if (d) {
            car.off = dropped = true;
            car.s = Math.max(car.s - d.s, 0);
            this.moveOnto(d.into, car, moving, car.lane);
            break;
          }

          car.leaving = true;
          car.exitAt = change.s;
        }
      }

      if (car.off) continue;

      if (
        !flow.into &&
        !car.leaving &&
        car.s > road.length - END_FADE - car.v * FADE
      ) {
        car.leaving = true;
        car.exitAt = road.length;
      }

      if (car.s >= road.length) {
        car.off = dropped = true;

        // On into the road it merges with, in the kerb lane.
        if (flow.into && !car.leaving) {
          const next = flow.into.flow;
          car.s = next.pastAdded(flow.into.s + car.s - road.length);
          this.moveOnto(next, car, moving, 0);
        }

        continue;
      }

      // Turning off onto another carriageway, from the left lanes.
      for (const d of flow.diverges) {
        if (d.byLane || before >= d.s || car.s < d.s || car.lane > 1) continue;

        if (car.leaving) continue;

        if (
          Math.random() < d.share / Math.min(lanesHere, 2) &&
          d.into.fits(car, 0, undefined, 0.5, car.s - d.s)
        ) {
          car.off = dropped = true;
          car.s -= d.s;
          this.moveOnto(d.into, car, moving);
          break;
        }
      }

      if (!car.off) flow.reserve(car, true);
    }

    if (dropped) flow.cars = cars.filter((car) => !car.off);

    if (!flow.fed) {
      for (; passed < blocks.length; passed++) {
        const block = blocks[passed];

        for (let lane = block.lo; lane <= block.hi; lane++)
          leaders[lane] = block;
      }

      flow.feed(leaders);
    }
  }

  /** Onto another carriageway, in `lane` or the nearest it has. */
  private moveOnto(flow: Flow, car: Car, moving: [Flow, Car][], lane = 0) {
    car.exclusiveLane = -1;
    car.hint = flow.road.locate(car.s);
    car.lane = Math.min(lane, flow.road.lanes[car.hint] - 1);
    car.lateral = flow.road.laneCentre(car.hint, car.lane);
    car.rearLateral = car.lateral;
    // The destination may still have drivers to step this frame. Reserve
    // this gap until all transfers are inserted into the sorted lists.
    flow.blocks.push({
      transfer: true,
      s: car.s,
      t: car.t,
      v: car.v,
      length: car.length,
      lo: car.lane,
      hi: car.lane,
      speed: car.v,
      held: 0,
    });
    flow.blocks.sort((a, b) => b.s - a.s);
    moving.push([flow, car]);
  }

  /**
   * Out of the way of any bus `car` is in, or just ahead of and holding up:
   * into another lane, else off the road.
   */
  private makeWay(flow: Flow, car: Car, now: number, dt: number) {
    for (const block of flow.blocks) {
      if (block.transfer || car.lane < block.lo || car.lane > block.hi)
        continue;
      const ahead = now - car.length - block.s;

      if (ahead < 0) {
        // In it, the bus having come along regardless.
        if (now <= block.s - block.length) continue;
      } else if (
        dt === 0 ||
        block.speed < BUS_MOVING ||
        ahead > MAKE_WAY + block.speed * MAKE_WAY_TIME
      ) {
        continue;
      }

      for (const lane of [block.lo - 1, block.hi + 1]) {
        if (
          lane >= 0 &&
          lane < flow.lanesAt(car.s) &&
          flow.fits(car, lane, car, ahead < 0 ? 0.3 : 1)
        ) {
          car.lane = lane;

          return;
        }
      }

      const rate = (1 + block.held / HELD_UP) / MAKE_WAY_EVERY;

      if (ahead < 0 || Math.random() < dt * rate) {
        car.leaving = true;

        return;
      }
    }
  }

  /** Into the faster lane beside, or back to the left when there's room. */
  private considerChange(flow: Flow, car: Car, leaders: (Leader | null)[]) {
    const lanes = flow.lanesAt(car.s);

    const gapIn = (lane: number) => {
      const leader = leaders[lane];

      return leader ? frontAt(leader, car.t) - leader.length - car.s : Infinity;
    };

    const own = gapIn(car.lane);
    let best = car.lane;
    let bestGain = 20;

    for (const lane of [car.lane - 1, car.lane + 1]) {
      if (lane < 0 || lane >= lanes) continue;

      // Keep left unless passing.
      const gain =
        Math.min(gapIn(lane), 500) -
        Math.min(own, 500) +
        (lane < car.lane ? 15 : -15);

      if (gain > bestGain) {
        best = lane;
        bestGain = gain;
      }
    }

    if (best !== car.lane && flow.fits(car, best, car)) car.lane = best;
  }

  /**
   * Joining where a stretch has too few for how busy it should be, and
   * leaving where it has too many: up to `room` new cars. Returns how many.
   */
  private control(flow: Flow, room: number) {
    const { zones, cars } = flow;

    for (const zone of zones) zone.count = 0;
    let z = zones.length - 1;

    for (const car of cars) {
      const at = flow.pos(car);

      while (z > 0 && at < zones[z].s0) z--;

      if (!car.leaving && car.exitAt === Infinity) zones[z].count++;
    }

    let joined = 0;

    for (const zone of zones) {
      const expected = flow.expected(zone.s0, zone.s1);

      if (zone.count < expected - TOLERANCE && zone.joins) {
        if (joined < room && flow.join(Math.min(zone.s0 + 5, zone.s1))) {
          joined++;
        }
      } else if (zone.count > expected + TOLERANCE && zone.leaves) {
        // The car furthest along, kerb lane first, turns off at the end.
        let pick: Car | null = null;

        for (let i = flow.indexAt(zone.s1); i < cars.length; i++) {
          const car = cars[i];

          if (flow.pos(car) < zone.s0) break;

          if (car.leaving || car.exitAt !== Infinity) continue;

          if (!pick || car.lane < pick.lane) pick = car;

          if (pick.lane === 0) break;
        }

        if (pick) pick.exitAt = Math.max(zone.s1, pick.s + 10);
      }
    }

    return joined;
  }
}
