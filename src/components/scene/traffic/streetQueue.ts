// Bus positions after bus spacing and any highway hold. Reuse the entries
// even though the order of the runs can change from one frame to the next.
export interface Footprint {
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
  length: number;
  width: number;
}

export class BusPositions {
  readonly buses: Footprint[] = [];
  count = 0;

  add(
    x: number,
    y: number,
    z: number,
    dx: number,
    dz: number,
    length: number,
    width: number
  ) {
    const d = Math.hypot(dx, dz);

    if (d < 0.001) return;
    const i = this.count++;
    const bus = (this.buses[i] ??= { x, y, z, dx, dz, length, width });
    bus.x = x;
    bus.y = y;
    bus.z = z;
    bus.dx = dx / d;
    bus.dz = dz / d;
    bus.length = length;
    bus.width = width;
  }
}

export const streetBuses = new BusPositions();

/** How a held-up departure stood, for the next frame to go on from. */
interface Following {
  delay: number;
  rate: number;
  ms: number;
  hidden: boolean;
}

// Distance between bumpers along this lane. Reject the next street,
// opposite lanes and bridges. Account for the swept width on bends.
function clearance(car: Footprint, b: Footprint) {
  const x = b.x - car.x,
    z = b.z - car.z;

  if (Math.abs(x) > 35 || Math.abs(z) > 35) return Infinity;
  const along = x * car.dx + z * car.dz;
  const across = Math.abs(x * car.dz - z * car.dx);
  const cos = car.dx * b.dx + car.dz * b.dz;
  const sin = Math.abs(car.dx * b.dz - car.dz * b.dx);
  const reach = (car.length + Math.abs(cos) * b.length + sin * b.width) / 2;

  if (along < -reach || Math.abs(car.y - b.y) > 2 + Math.abs(along) * 0.2)
    return Infinity;

  if (across > (car.width + Math.abs(cos) * b.width + sin * b.length) / 2)
    return Infinity;

  // Yield just before a crossing that is already occupied. Ignore
  // diverging lanes further away and opposing cars out of our path.
  if (Math.abs(cos) < 0.7 && along >= reach && along < reach + 6)
    return along - reach;

  if (cos < 0.7 || along < 0) {
    if (
      along >= reach ||
      Math.abs(x * b.dz - z * b.dx) >
        (b.width + Math.abs(cos) * car.width + sin * car.length) / 2
    )
      return Infinity;

    return -1;
  }

  return along - reach;
}

// A previous-frame leader may be on a different route or tile. Keep
// departures in CELL-metre cells (the reach of clearance), including cars that
// are still on time. Reuse the footprint slots as the view changes.
interface Occupant extends Footprint {
  id: number;
  next: number;
}

//
// The cells are a fixed table, not a Map: emptied and filled again every
// frame, a Map throws its storage away and grows it back each time. Two
// cells can share a place in it, which only offers gap() cars too far off
// for clearance() to count.
const CELL = 36;
const PLACES = 4096;

const placeOf = (cx: number, cz: number) =>
  (Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663)) & (PLACES - 1);

class TrafficGrid {
  /** The last car added at each place, -1 for none; each has the one before. */
  private readonly heads = new Int32Array(PLACES).fill(-1);
  private entries: Occupant[] = [];
  private count = 0;

  clear() {
    this.heads.fill(-1);
    this.count = 0;
  }

  /** Copies `car` in, for the caller to use again for the next. */
  add(id: number, car: Footprint) {
    const place = placeOf(Math.floor(car.x / CELL), Math.floor(car.z / CELL));
    const next = this.heads[place];
    const i = this.count++;
    const entry = (this.entries[i] ??= { ...car, id, next });
    entry.id = id;
    entry.x = car.x;
    entry.y = car.y;
    entry.z = car.z;
    entry.dx = car.dx;
    entry.dz = car.dz;
    entry.length = car.length;
    entry.width = car.width;
    entry.next = next;
    this.heads[place] = i;
  }

  gap(id: number, car: Footprint, previous: boolean) {
    const cx = Math.floor(car.x / CELL);
    const cz = Math.floor(car.z / CELL);
    let gap = Infinity;

    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        let i = this.heads[placeOf(cx + dx, cz + dz)];

        while (i >= 0) {
          const other = this.entries[i];
          i = other.next;

          if (other.id === id) continue;

          // Follow a car even before its tile is processed. At crossings
          // give priority to the first through this frame, avoiding a tie.
          if (
            previous &&
            (!Number.isFinite(other.id) ||
              (other.x - car.x) * car.dx + (other.z - car.z) * car.dz <= 0 ||
              car.dx * other.dx + car.dz * other.dz < 0.85)
          )
            continue;
          gap = Math.min(gap, clearance(car, other));
        }
      }

    return gap;
  }
}

// Slow each departure's clock, keeping it on the same rounded route
// across tile boundaries. Only delayed cars need a separate clock.
export class StreetQueue {
  private previous = new Map<number, Following>();
  private current = new Map<number, Following>();
  /** Records of the frame before last, to write this frame's into. */
  private spare: Following[] = [];
  private seconds = 0;
  private elapsed = 0;
  private longest = 0;
  private last = new TrafficGrid();
  traffic = new TrafficGrid();
  private readonly car: Footprint = {
    x: 0,
    y: 0,
    z: 0,
    dx: 0,
    dz: 0,
    length: 0,
    width: 0,
  };
  lookback = 0;
  brake = false;

  begin(seconds: number, buses: BusPositions, eyeX: number, eyeZ: number) {
    this.elapsed = Math.max(0, (seconds - this.seconds) * 1000);
    this.seconds = seconds;
    const oldest = this.previous;
    this.previous = this.current;
    this.current = oldest;

    // Not reused before now: a neighbouring tile on the same route asks
    // time() again after follow() has written this frame's.
    for (const car of oldest.values()) this.spare.push(car);
    oldest.clear();

    if (this.elapsed > 1000) this.previous.clear();
    this.lookback = this.previous.size ? this.longest + this.elapsed : 0;
    this.longest = 0;
    const grid = this.last;
    this.last = this.traffic;
    this.traffic = grid;
    grid.clear();

    if (this.elapsed > 1000) this.last.clear();

    for (let i = 0; i < buses.count; i++) {
      const b = buses.buses[i];

      if (Math.abs(b.x - eyeX) < 2040 && Math.abs(b.z - eyeZ) < 2040)
        grid.add(NaN, b);
    }
  }

  time(id: number, nominal: number, gates?: number[]) {
    const car = this.previous.get(id);

    if (!car) return nominal;
    const ms = nominal - Math.max(0, car.delay + (1 - car.rate) * this.elapsed);

    // A bus may have made this departure miss its original green.
    if (gates)
      for (let i = 0; i < gates.length; i += 2) {
        const line = gates[i];

        if (
          car.ms <= line &&
          ms > line &&
          (this.seconds + gates[i + 1]) % 30 >= 10
        )
          return line;
      }

    return ms;
  }

  follow(
    id: number,
    nominal: number,
    ms: number,
    x: number,
    y: number,
    z: number,
    heading: number,
    length: number,
    width: number
  ) {
    this.brake = false;
    const car = this.car;
    car.x = x;
    car.y = y;
    car.z = z;
    car.dx = Math.sin(heading);
    car.dz = Math.cos(heading);
    car.length = length;
    car.width = width;

    const gap = Math.min(
      this.last.gap(id, car, true),
      this.traffic.gap(id, car, false)
    );

    const old = this.previous.get(id);
    const hidden = gap < 0 || (old?.hidden === true && gap < 1);

    if (!hidden) this.traffic.add(id, car);

    const delay = nominal - ms;

    if (gap > 18 && delay <= 0 && !old) return true;

    // Stop two metres short. Limit acceleration on release and recover
    // lost time gently, without skipping any of the intervening turns.
    const target = Math.min(
      Math.sqrt(Math.max(0, gap - 2) / 18),
      delay > 0 ? 1.18 : 1
    );

    const rate = Math.min(target, (old?.rate ?? 1) + this.elapsed * 0.00032);
    this.brake = rate < 0.93 || ms === old?.ms;

    if (rate < 1 || delay > 0 || hidden) {
      const next = this.spare.pop();

      if (next) {
        next.delay = delay;
        next.rate = rate;
        next.ms = ms;
        next.hidden = hidden;
        this.current.set(id, next);
      } else this.current.set(id, { delay, rate, ms, hidden });
      this.longest = Math.max(this.longest, delay);
    }

    return !hidden;
  }
}
