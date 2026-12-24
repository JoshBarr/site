import { PreparedModels } from "../assets/PreparedModels";
import { PreviewResources } from "../renderer";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { CameraControls } from "@react-three/drei";
import { Color, WebGPURenderer } from "three/webgpu";
import GUI from "lil-gui";
import { useFrameCamera } from "../frame/camera";
import { FRAME_PRIORITY } from "../frameOrder";
import { obstructionLights } from "./common";
import { LatticeTower, towerLights } from "./LatticeTower";
import { KAUKAU_TOWER, MT_VICTORIA_TOWER } from "./latticeGeometry";
import { ObstructionLights } from "./ObstructionLights";
import { turbineLights } from "./turbineLights";
import { E_44, SWT_2_3_82 } from "./turbineModels";
import { TurbineFarm, Wind, WindTurbines } from "./WindTurbines";
import type { Span, Structure, StructureType } from "../power/grid";
import { layOut } from "../power/network";
import { Pylons } from "../power/Pylons";
import { Wires } from "../power/Wires";
import { applyToneMapping } from "../tone";

// Standalone bench for the landmark assets, and a line of each kind of
// pylon: each on flat ground, with the wind, time and light under control.
// /landmarks

type Point = [number, number, number];

const KAUKAU: Point = [0, 0, 0];
const MT_VICTORIA: Point = [-70, 0, 40];
const BROOKLYN: Point = [110, 0, 10];

/** A small ridge-line farm. */
const FARM: Point[] = [
  [300, 0, -120],
  [520, 0, -60],
  [740, 0, -150],
  [960, 0, -80],
  [420, 0, 180],
  [660, 0, 230],
];

/**
 * Each kind of Transpower's structures (see ../power/towers.ts), with a
 * typical height: [type, kV, height m].
 */
const PYLONS: [StructureType, number, number][] = [
  ["D", 220, 44],
  ["D", 110, 29],
  ["S", 220, 19],
  ["S", 110, 23],
  ["D", 350, 34],
  ["DP", 110, 24],
  ["SP", 110, 19],
  ["PI", 110, 15],
];

/** Where the first pylon of each line stands, and how the lines are laid. */
const PYLONS_AT: Point = [-200, 0, 500];
const PYLON_SPAN = 320;
const PYLON_LINES = 80;

/**
 * A short line of each kind, side by side: three of it, and a gantry to
 * land on. Eastings stand in for x, northings for z.
 */
const GRID = (() => {
  const structures: Structure[] = [];
  const spans: Span[] = [];

  PYLONS.forEach(([type, kv, height], line) => {
    const z = PYLONS_AT[2] + line * PYLON_LINES;

    for (let i = 0; i < 4; i++) {
      const x = PYLONS_AT[0] + Math.min(i, 2.5) * PYLON_SPAN;

      if (i > 0) spans.push([structures.length - 1, structures.length, 0.5, 0]);
      structures.push(
        i < 3 ? [x, z, 0, height, type, kv] : [x, z, 0, 0, "X", kv]
      );
    }
  });

  return { structures, spans };
})();

const VIEWS = new Map(
  Object.entries({
    "Mt Kaukau": [
      [130, 45, 170],
      [0, 55, 0],
    ],
    "Mt Victoria": [
      [-20, 18, 100],
      [-70, 22, 40],
    ],
    Brooklyn: [
      [170, 30, 80],
      [110, 38, 10],
    ],
    "Brooklyn rotor": [
      [113, 46, 34],
      [110, 46, 10],
    ],
    "Siemens farm": [
      [380, 50, 520],
      [620, 60, 0],
    ],
    "Siemens nacelle": [
      [330, 75, -80],
      [300, 68, -120],
    ],
    Pylons: [
      [-420, 70, 780],
      [120, 20, 760],
    ],
    "Pylons, 220 kV": [
      [60, 30, 440],
      [120, 24, 500],
    ],
    "Pylons, flat 220 kV": [
      [70, 16, 610],
      [120, 14, 660],
    ],
    "Pylons, HVDC": [
      [50, 24, 770],
      [120, 22, 820],
    ],
    "Pylons, poles": [
      [70, 16, 1010],
      [120, 12, 960],
    ],
    "Pylons, gantries": [
      [520, 30, 700],
      [600, 8, 780],
    ],
    "Everything, 2 km": [
      [500, 250, 2000],
      [450, 40, 0],
    ],
    "Everything, 9 km": [
      [500, 500, 9000],
      [450, 40, 0],
    ],
  } satisfies Record<string, [Point, Point]>)
);

interface Settings {
  windSpeed: number;
  windDirection: number;
  timeScale: number;
  night: boolean;
  /** Compass bearing of the sun (or moon). */
  sun: number;
  view: string;
}

function Lighting({ night, sun }: { night: boolean; sun: number }) {
  const scene = useThree((state) => state.scene);
  useEffect(() => {
    scene.background = new Color(night ? "#0a0d14" : "#a9bccb");
    obstructionLights.value = night ? 1 : 0;
  }, [scene, night]);

  return (
    <>
      <ambientLight intensity={night ? 0.08 : 0.35} />
      <directionalLight
        position={[
          Math.sin((sun * Math.PI) / 180) * 700,
          night ? 300 : 500,
          -Math.cos((sun * Math.PI) / 180) * 700,
        ]}
        intensity={night ? 0.25 : 3}
        color={night ? "#9fb0d0" : "#fff6ea"}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0002}
        shadow-normalBias={0.3}
        shadow-camera-left={-1200}
        shadow-camera-right={1200}
        shadow-camera-top={1200}
        shadow-camera-bottom={-1200}
        shadow-camera-far={3000}
      />
    </>
  );
}

function Ground({ night }: { night: boolean }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-0.05} receiveShadow>
      <planeGeometry args={[60000, 60000]} />
      <meshStandardMaterial
        color={night ? "#20251f" : "#5d6955"}
        roughness={1}
      />
    </mesh>
  );
}

function View({ view }: { view: string }) {
  const controls = useRef<React.ComponentRef<typeof CameraControls>>(null);
  useEffect(() => {
    const found = VIEWS.get(view);

    if (!found) return;

    const [[px, py, pz], [tx, ty, tz]] = found;
    controls.current?.setLookAt(px, py, pz, tx, ty, tz, true);
  }, [view]);

  return (
    <CameraControls
      ref={controls}
      makeDefault
      minDistance={5}
      maxDistance={20000}
    />
  );
}

function Assets({ settings }: { settings: Settings }) {
  useFrameCamera();
  // The shared visibility callbacks have positive priorities, so R3F leaves
  // the draw to this canvas just as it does in Wellington.
  useFrame(({ gl, scene, camera }) => gl.render(scene, camera), FRAME_PRIORITY);

  const wind: Wind = useMemo(
    () => ({ speed: settings.windSpeed, direction: settings.windDirection }),
    [settings.windSpeed, settings.windDirection]
  );

  const turbines = useMemo(
    (): TurbineFarm[] => [
      { model: E_44, positions: [BROOKLYN] },
      { model: SWT_2_3_82, positions: FARM },
    ],
    []
  );

  const grid = useMemo(
    () => layOut(GRID.structures, GRID.spans, (x, z, y) => [x, y, z], 1),
    []
  );

  const lights = useMemo(
    () => [
      ...turbineLights(SWT_2_3_82, FARM),
      ...towerLights(KAUKAU_TOWER, KAUKAU),
      ...towerLights(MT_VICTORIA_TOWER, MT_VICTORIA),
    ],
    []
  );

  return (
    <>
      <PreparedModels url="/scenery/towers.bin">
        {(models) => (
          <>
            <LatticeTower
              models={models}
              id="kaukau"
              spec={KAUKAU_TOWER}
              position={KAUKAU}
            />
            <LatticeTower
              models={models}
              id="victoria"
              spec={MT_VICTORIA_TOWER}
              position={MT_VICTORIA}
            />
            <WindTurbines
              models={models}
              farms={turbines}
              wind={wind}
              timeScale={settings.timeScale}
            />
          </>
        )}
      </PreparedModels>
      <ObstructionLights lights={lights} />
      <Pylons towers={grid.towers} />
      <Wires wires={grid.wires} />
    </>
  );
}

/** ?view=Brooklyn&wind=12,300&time=20&sun=150&night to start from a given state. */
function initialSettings(): Settings {
  const params = new URLSearchParams(location.search);

  const [speed, direction] = (params.get("wind") ?? "7,340")
    .split(",")
    .map(Number);

  const view = params.get("view");

  return {
    windSpeed: Number.isFinite(speed) ? speed : 7,
    windDirection: Number.isFinite(direction) ? direction : 340,
    timeScale: Number(params.get("time")) || 1,
    night: params.has("night"),
    sun: Number(params.get("sun") ?? 300),
    view: view && VIEWS.has(view) ? view : "Siemens farm",
  };
}

function useSettings() {
  const [settings, setSettings] = useState<Settings>(initialSettings);

  useEffect(() => {
    const values = { ...settings };
    const gui = new GUI({ title: "Landmarks" });
    const update = () => setSettings({ ...values });
    gui
      .add(values, "windSpeed", 0, 40, 0.5)
      .name("wind m/s (10 m)")
      .onChange(update);
    gui
      .add(values, "windDirection", 0, 360, 5)
      .name("wind from °")
      .onChange(update);
    gui.add(values, "timeScale", 1, 60, 1).name("time ×").onChange(update);
    gui.add(values, "night").onChange(update);
    gui.add(values, "sun", 0, 360, 5).name("sun bearing °").onChange(update);
    gui.add(values, "view", [...VIEWS.keys()]).onChange(update);

    return () => gui.destroy();
    // The GUI owns its copy; built once.
  }, []);

  return settings;
}

export const LandmarksPreview: React.FC = () => {
  const settings = useSettings();

  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      gl={async (props) => {
        const renderer = new WebGPURenderer({
          // SAFETY: R3F's props are for a WebGLRenderer, and WebGPURenderer
          // takes the same ones; the types differ only in which declaration
          // of OffscreenCanvas each was built against.
          ...(props as any),
          antialias: true,
          forceWebGL: new URLSearchParams(location.search).has("webgl"),
        });

        await renderer.init();

        return renderer;
      }}
      camera={{ fov: 50, near: 1, far: 80000, position: [0, 50, 300] }}
      // As the scene: after R3F has put in its default, ACES.
      onCreated={({ gl }) => applyToneMapping(gl)}
    >
      <PreviewResources />
      <Lighting night={settings.night} sun={settings.sun} />
      <Ground night={settings.night} />
      <Assets settings={settings} />
      <View view={settings.view} />
    </Canvas>
  );
};
