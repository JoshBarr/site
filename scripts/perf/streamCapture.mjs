// Installed in a fresh ?cost&predict page by cameraPaths. Wrap only this
// page's loader, never enqueue extra work or advance the camera.
export async function streamCapture(page, delay) {
  await page.addInitScript(() =>
    performance.setResourceTimingBufferSize(65536)
  );
  let running = false;

  if (delay)
    await page.route(/\/trees\/(pages|\d+)\/.*\.bin/, async (route) => {
      if (running) await new Promise((done) => setTimeout(done, delay));
      await route.continue();
    });

  return {
    async begin() {
      await page.waitForFunction(
        () => {
          const s = window.__cost?.treeStream;

          return (
            s?.lastPlan.current &&
            !s.state.inFlight.size &&
            !s.state.queued &&
            !s.arrivals.waiting
          );
        },
        null,
        { timeout: 30000 }
      );
      running = true;
      await page.evaluate(start, delay);
    },
  };
}

function start(delay) {
  const { state, index, limits, slots, rank, arrivals, lastPlan } =
    window.__cost.treeStream;

  if (
    state.inFlight.size ||
    state.queued ||
    arrivals.waiting ||
    state.failed.size
  )
    throw Error("Need a settled tree cache");

  const initial = Array.from(state.resident, ([key, e]) => [
    key,
    e.bands,
    e.lastUsed - state.frame,
    e.data.length / 4,
  ]);

  const packed = performance.getEntriesByType("resource").flatMap((entry) => {
    const path = new URL(entry.name).pathname;
    const i = path.indexOf("/trees/pages/");

    return i < 0 ? [] : [path.slice(i + 7)];
  });

  const { read, plan } = state;
  const { settle, arrived } = arrivals;
  const remove = state.inFlight.delete;

  const tasks = new Map(),
    pending = new Set();

  const frames = [],
    jobs = [],
    views = [];

  const ids = new Map(index.tiles.map((tile, i) => [tile, i]));
  let frame, job, started;

  // Use the camera actually seen by the tree layer (before the late
  // camera rig), including every requested prefix in manifest order.
  function view(camera) {
    const demand = [];

    for (const p of camera) demand.push(ids.get(p.tile), p.camera, p.distance);

    return views.push(demand) - 1;
  }

  let current = view(lastPlan.current.camera);
  state.plan = (...args) => {
    const result = plan(...args);
    current = view(result.camera);
    frame.view = current;

    return result;
  };

  state.read = async (tile, band) => {
    const task = { id: ids.get(tile), band, start: frames.length - 1 };
    jobs.push(task);
    tasks.set(tile.key, task);
    const before = performance.now();
    const result = await read(tile, band);
    task.ms = performance.now() - before;
    task.ready = frames.length;

    return result;
  };

  // The loader releases its slot synchronously inside the arrival's apply.
  state.inFlight.delete = function (key) {
    job = tasks.get(key);
    tasks.delete(key);

    return remove.call(this, key);
  };

  arrivals.arrived = function (item) {
    if (item.rank < rank) pending.add(item);
    const { apply } = item;
    item.apply = () => {
      const before = performance.now();
      job = null;
      apply();
      const end = performance.now();

      if (item.rank < rank) {
        pending.delete(item);
        frame.otherBytes += item.bytes;
        frame.otherMs = end - started;
        frame.otherCount++;
      } else if (job) {
        job.install = frames.length - 1;
        job.cost = end - before;
        job.bytes = item.bytes;
      }
    };

    arrived.call(this, item);
  };

  arrivals.settle = function (room, ...args) {
    if (!room) throw Error("Capture only after the first view");
    frame = {
      view: current,
      ms: room.ms,
      bytes: room.bytes,
      otherCount: 0,
      otherBytes: 0,
      otherMs: 0,
    };
    frames.push(frame);
    started = performance.now();
    const count = settle.call(this, room, ...args);
    frame.blocked = pending.size > 0;

    return count;
  };

  window.__prediction.reset();
  window.endStream = () => {
    const { samples } = window.__prediction.read();
    state.read = read;
    state.plan = plan;
    state.inFlight.delete = remove;
    arrivals.arrived = arrived;
    arrivals.settle = settle;
    delete window.endStream;

    if (
      state.failed.size ||
      frames.length !== samples.length ||
      jobs.some((t) => t.install === undefined)
    )
      throw Error(
        "Incomplete stream trace: " +
          JSON.stringify([
            frames.length,
            samples.length,
            state.failed.size,
            tasks.size,
          ])
      );

    return {
      version: index.manifest.version,
      delay,
      initial,
      packed,
      slots,
      cap: limits.cap,
      full: limits.full,
      most: limits.most,
      frames,
      jobs,
      views,
      final: state.loadedTrees,
    };
  };
}
