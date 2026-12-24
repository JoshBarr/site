import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import type { IndirectStorageBufferAttribute, Object3D } from "three/webgpu";
import { isWebGPU, useRenderer } from "./renderer";
import { renderScale } from "./governor";
import { typing } from "./walk";

// What the frame costs, in a corner of the page: ` (the key above Tab) shows
// and hides it, ?perf starts with it up. Reads the counts three keeps anyway
// and adds what they leave out, so it can be left up while timing something,
// where ?stats times every call and slows the frame by it.

/** How often the readout refreshes, s. */
const EVERY = 0.5;

/** A gap longer than this, s, wasn't a frame: the tab was behind. */
const PAUSE = 1;

/** Late, for a 60 Hz screen: a refresh was missed, ms. */
const LATE = 20;

const MB = 2 ** 20;

/** Chrome's own, and only Chrome's: it isn't in TypeScript's DOM types. */
interface HeapMemory {
  usedJSHeapSize: number;
}

/** The JS heap in use, bytes, or null where the browser won't say. */
function heapUsed() {
  // SAFETY: only read, and only if it's there.
  const { memory } = performance as { memory?: HeapMemory };

  return memory ? memory.usedJSHeapSize : null;
}

/** As much of three's render object and Info as the count needs. */
interface Drawn {
  object: Object3D;
  getIndirect(): IndirectStorageBufferAttribute | null;
  getIndirectOffset(): number | number[];
}

interface Counts {
  update(object: Object3D, count: number, instances: number): void;
}

/**
 * Has three's counts take in indirect draws, which it leaves out: here
 * that's all the buildings, trees, shrubs and roads. Their sizes are read
 * from the arguments they're drawn with, which this scene writes itself
 * (./multiDraw.ts). Returns a function that puts three's own way back.
 */
function countIndirect(renderer: { backend: object }) {
  if (!isWebGPU(renderer)) return () => {};

  // SAFETY: the backend's internals are untyped. WebGPUBackend's draw takes
  // a render object and the renderer's info, and is on its prototype.
  const backend = renderer.backend as {
    draw?: (drawn: Drawn, info: Counts) => void;
  };

  const { draw } = backend;

  if (!draw) return () => {};

  backend.draw = function (drawn, info) {
    draw.call(this, drawn, info);
    const args = drawn.getIndirect();

    if (!args) return;
    const offsets = drawn.getIndirectOffset();

    for (const offset of Array.isArray(offsets) ? offsets : [offsets]) {
      const at = offset / Uint32Array.BYTES_PER_ELEMENT;
      info.update(drawn.object, args.array[at], args.array[at + 1]);
    }
  };

  return () => {
    delete backend.draw;
  };
}

const newWindow = () => ({
  time: 0,
  frames: 0,
  late: 0,
  worst: 0,
  script: 0,
  worstScript: 0,
  /** The heap's growth between frames, bytes, and how often it shrank. */
  allocated: 0,
  collections: 0,
});

const whole = new Intl.NumberFormat("en-NZ", { maximumFractionDigits: 0 });

function Readout() {
  const renderer = useRenderer();
  const div = useRef<HTMLDivElement | null>(null);
  const started = useRef(0);
  const heap = useRef<number | null>(null);
  const window = useRef(newWindow());

  useEffect(() => {
    const element = document.createElement("div");
    element.setAttribute("aria-label", "Performance");

    Object.assign(element.style, {
      position: "fixed",
      left: "8px",
      bottom: "8px",
      zIndex: "10",
      padding: "6px 8px",
      borderRadius: "4px",
      background: "rgba(0, 0, 0, 0.7)",
      color: "#eee",
      font: "11px/1.45 ui-monospace, monospace",
      whiteSpace: "pre",
      pointerEvents: "none",
    });

    document.body.appendChild(element);
    div.current = element;

    return () => element.remove();
  }, []);

  useEffect(() => countIndirect(renderer), [renderer]);

  // First of all in the frame, and last: between them is all the scene's
  // own script, drawing included.
  useFrame(() => {
    started.current = performance.now();
  }, -1e8);

  useFrame((_, delta) => {
    if (delta > PAUSE) return;

    const now = window.current;
    const ms = delta * 1000;
    const script = performance.now() - started.current;
    now.time += delta;
    now.frames++;
    now.worst = Math.max(now.worst, ms);
    now.script += script;
    now.worstScript = Math.max(now.worstScript, script);

    if (ms > LATE) now.late++;

    const used = heapUsed();

    if (used !== null && heap.current !== null) {
      if (used < heap.current) now.collections++;
      else now.allocated += used - heap.current;
    }

    heap.current = used;

    if (now.time < EVERY || !div.current) return;

    // Three starts these again each frame. Read after the last draw, they're
    // the whole frame's: the shadow maps, the mirror and the lens too.
    const { render, memory } = renderer.info;
    const { frames, time } = now;

    div.current.textContent = [
      `${Math.round(frames / time)} fps   ${now.late} late`,
      `frame      ${((time * 1000) / frames).toFixed(1)} ms   worst ${now.worst.toFixed(1)}`,
      `script     ${(now.script / frames).toFixed(1)} ms   worst ${now.worstScript.toFixed(1)}`,
      `draw calls ${whole.format(render.drawCalls)}   renders ${render.frameCalls}`,
      `triangles  ${(render.triangles / 1e6).toFixed(2)} M`,
      `gpu memory ${whole.format(memory.total / MB)} MB   scale ${renderScale()}`,
      used === null
        ? "js heap    not reported by this browser"
        : `js heap    ${whole.format(used / MB)} MB   ` +
          `+${(now.allocated / MB / time).toFixed(0)} MB/s   gc ${now.collections}`,
    ].join("\n");
    window.current = newWindow();
  }, 1e8);

  return null;
}

/** The readout, while it's asked for. In the Canvas, for its frames. */
export function PerfOverlay() {
  const [shown, setShown] = useState(() =>
    new URLSearchParams(location.search).has("perf")
  );

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.code !== "Backquote" || e.repeat || typing(e.target)) return;

      if (e.metaKey || e.ctrlKey || e.altKey) return;
      setShown((up) => !up);
    };

    addEventListener("keydown", press);

    return () => removeEventListener("keydown", press);
  }, []);

  return shown ? <Readout /> : null;
}
