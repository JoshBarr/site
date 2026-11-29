import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { WebGPURenderer } from "three/webgpu";
import { useRenderer } from "./renderer";
import { canopyDials, canopyOption } from "./terrain/canopyRelief";
import { treeFullDistance, treeMaxDistance } from "./trees/material";

// ?stats: three's Inspector (CPU and GPU time for each render and compute
// call, per frame) plus a readout of what each frame draws.

/** How often the readout refreshes, s. */
const READOUT_EVERY = 0.5;

/** The costliest render and compute calls listed, by GPU time. */
const TOP_CALLS = 6;

/** The Inspector's running averages per call, which its types leave out. */
interface CallStats {
  stats?: {
    name: string;
    gpu: number;
    renderTarget?: { width: number; height: number } | null;
  }[];
}

/**
 * Each call's own average GPU time, ms, costliest first, named with its
 * target's size so the shadow maps, reflection and scene pass tell apart.
 */
function costliestCalls(renderer: WebGPURenderer) {
  // SAFETY: under ?stats the inspector is three's Inspector, which keeps
  // statsData (examples/jsm/inspector/Inspector.js); it's only untyped.
  const inspector = renderer.inspector as typeof renderer.inspector & {
    statsData?: Map<string, CallStats>;
  };

  const calls: [string, number][] = [];

  for (const { stats } of inspector.statsData?.values() ?? []) {
    if (!stats?.length) continue;

    const recent = stats.slice(-30);
    const gpu = recent.reduce((sum, s) => sum + s.gpu, 0) / recent.length;
    const { name, renderTarget } = stats[stats.length - 1];

    const size = renderTarget
      ? ` ${renderTarget.width}x${renderTarget.height}`
      : "";

    calls.push([`${name}${size}`, gpu]);
  }

  return calls.sort((a, b) => b[1] - a[1]).slice(0, TOP_CALLS);
}

export const showStats = () =>
  new URLSearchParams(location.search).has("stats");

/** ?stats=dump: every call's times on <html>, for a script to read. */
const DUMP =
  typeof location !== "undefined" &&
  new URLSearchParams(location.search).get("stats") === "dump";

/** A call as the Inspector records it each frame. */
interface CallFrame {
  name: string;
  cpu: number;
  gpu: number;
  children?: CallFrame[];
  renderTarget?: { width: number; height: number } | null;
}

/**
 * Every call made in the last second or so, by name and target size: its
 * own CPU time (a call's includes the calls nested in it, so less theirs)
 * and its own GPU span, ms a frame, and how many calls a frame share the
 * name.
 */
function everyCall(renderer: WebGPURenderer, seen: WeakSet<object>) {
  // SAFETY: as costliestCalls.
  const inspector = renderer.inspector as typeof renderer.inspector & {
    statsData?: Map<string, { stats?: CallFrame[] }>;
  };

  const calls = new Map<string, { cpu: number; gpu: number; count: number }>();

  for (const { stats } of inspector.statsData?.values() ?? []) {
    if (!stats?.length) continue;

    const latest = stats[stats.length - 1];

    // Not called since the last reading: a shadow map that's up to date.
    if (seen.has(latest)) continue;
    seen.add(latest);

    const recent = stats.slice(-30);

    const own = (call: CallFrame) =>
      call.cpu - (call.children ?? []).reduce((sum, c) => sum + c.cpu, 0);

    const size = latest.renderTarget
      ? ` ${latest.renderTarget.width}x${latest.renderTarget.height}`
      : "";

    const name = `${latest.name}${size}`;
    const sum = calls.get(name) ?? { cpu: 0, gpu: 0, count: 0 };
    sum.cpu += recent.reduce((total, s) => total + own(s), 0) / recent.length;
    sum.gpu += recent.reduce((total, s) => total + s.gpu, 0) / recent.length;
    sum.count++;
    calls.set(name, sum);
  }

  return [...calls].map(([name, sum]) => ({ name, ...sum }));
}

/**
 * ?off=trees,dof,…: parts left out, to measure what each costs by the frame
 * time it gives back. GPU timestamps can't: on Apple's tiled GPUs a pass's
 * span takes in most of the frame.
 */
export function switchedOff(part: string) {
  return (
    new URLSearchParams(location.search)
      .get("off")
      ?.split(",")
      .includes(part) ?? false
  );
}

/** Hands the renderer to three's Inspector, which then times every call. */
export async function attachInspector(renderer: WebGPURenderer) {
  const { Inspector } = await import("three/addons/inspector/Inspector.js");

  const inspector = new Inspector();

  renderer.inspector = inspector;
  // Counted across the frame's render calls, and reset by Stats below.
  renderer.info.autoReset = false;

  // EXPLORATION: the far trees' dials, on the Inspector's Parameters tab.
  const trees = inspector.createParameters("Far trees");
  trees.add(treeFullDistance, "value", 200, 6000, 50).name("every tree to, m");
  trees.add(treeMaxDistance, "value", 1000, 20000, 250).name("none past, m");

  if (canopyOption() !== null) {
    const canopy = inspector.createParameters("Canopy relief (?canopy)");

    const dials: [keyof typeof canopyDials, number, number, number][] = [
      ["start", 0, 3000, 50],
      ["full", 0, 5000, 50],
      ["farPixel", 1, 30, 0.5],
      ["ceiling", 5, 80, 1],
      ["relax", 0.2, 1, 0.05],
      ["coverGain", 0.5, 3, 0.05],
      ["wall", 0, 1, 0.05],
      ["lodBias", -3, 2, 0.25],
      ["shade", 0, 1, 0.05],
      ["height", 0, 3, 0.05],
    ];

    for (const [name, least, most, step] of dials) {
      canopy.add(canopyDials[name], "value", least, most, step).name(name);
    }
  }
}

/**
 * Marks frames for the Inspector (R3F runs its own loop, not three's, which
 * would), and shows draw calls and triangles summed over every render call
 * in the frame: shadow maps, reflection, scene pass and post.
 */
export function Stats() {
  const renderer = useRenderer();
  const readout = useRef<HTMLDivElement | null>(null);
  const since = useRef(0);
  const dumped = useRef(new WeakSet<object>());
  const frames = useRef({ time: 0, count: 0 });

  useEffect(() => {
    const div = document.createElement("div");

    Object.assign(div.style, {
      position: "fixed",
      left: "8px",
      top: "8px",
      zIndex: "10",
      padding: "6px 8px",
      borderRadius: "4px",
      background: "rgba(0, 0, 0, 0.6)",
      color: "#eee",
      font: "11px/1.4 ui-monospace, monospace",
      whiteSpace: "pre",
      pointerEvents: "none",
    });

    document.body.appendChild(div);
    readout.current = div;

    return () => div.remove();
  }, []);

  useFrame((_, delta) => {
    const { render, compute } = renderer.info;
    since.current += delta;
    frames.current.time += delta;
    frames.current.count++;

    if (readout.current && since.current >= READOUT_EVERY) {
      since.current = 0;

      if (DUMP) {
        document.documentElement.dataset.calls = JSON.stringify({
          frame: (frames.current.time / frames.current.count) * 1000,
          draws: render.drawCalls,
          triangles: render.triangles,
          calls: everyCall(renderer, dumped.current),
        });
      }

      frames.current = { time: 0, count: 0 };
      readout.current.textContent = [
        `${Math.round(1 / delta)} fps  ${(delta * 1000).toFixed(1)} ms`,
        `renders ${render.frameCalls}  draws ${render.drawCalls}`,
        `triangles ${(render.triangles / 1e6).toFixed(2)} M`,
        `computes ${compute.frameCalls}`,
        "gpu ms, own:",
        ...costliestCalls(renderer).map(
          ([name, gpu]) => `${gpu.toFixed(2).padStart(6)}  ${name}`
        ),
      ].join("\n");
    }

    renderer.info.reset();
    renderer.inspector.begin();
  }, -1e9);

  useFrame(() => renderer.inspector.finish(), 1e9);

  return null;
}
