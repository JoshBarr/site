import { useMemo, useRef, useState, useEffect, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { WebGPURenderer, type Group } from "three/webgpu";
import { aircraftPreviews } from "../flights/AircraftPreview";
import { vehiclePreviews, VehicleFloor } from "../traffic/VehiclePreview";
import { shipPreviews } from "../vessels/ShipPreview";
import styles from "./ModelBrowser.module.css";

const levels = ["Close", "Medium", "Low", "Far"] as const;

type Level = (typeof levels)[number];

export interface PreviewModel {
  name: string;
  reference: string;
  search?: string;
  code?: string;
  length: number;
  width: number;
  centre: number;
  planCentre?: number;
  scale: number;
  thresholds: [number, number] | [number, number, number];
  bakeInfo?: (renderedPixels: number) => { size: number; views: number };
  airborne?: boolean;
  retracts?: boolean;
  wheels?: boolean;
  registrations?: string[];
  variants?: PreviewModel[];
  sharedWith?: string;
  drawing?: { name: string; url: string };
  build: (
    level: Level,
    gear: boolean,
    registration: number
  ) => {
    triangles: number;
    draw: (wire: boolean, pixels?: number, rolling?: boolean) => ReactNode;
    dispose?: () => void;
  };
}

const normalize = (s: string) =>
  s
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

function exactVariant(entry: PreviewModel, term: string) {
  if (!term) return -1;

  return (
    entry.variants?.findIndex((v) => v.code && normalize(v.code) === term) ?? -1
  );
}

const categories = [
  { name: "Aircraft", items: aircraftPreviews },
  { name: "Ships", items: shipPreviews },
  { name: "Vehicles", items: vehiclePreviews },
];

// The model spans one unit along its length. In actual-size mode invert
// the same centre-of-view projection used by the scene's LOD selection.
// Looking down the bow still foreshortens it naturally.
function Frame({
  children,
  pixels,
  fit,
}: {
  children: ReactNode;
  pixels?: number;
  fit: number;
}) {
  const frame = useRef<Group>(null);
  const camera = useThree((state) => state.camera);
  const height = useThree((state) => state.size.height);
  useEffect(() => {
    if ("isOrthographicCamera" in camera && camera.isOrthographicCamera) {
      camera.zoom = height * 1.15;
      camera.updateProjectionMatrix();
    }
  }, [camera, height]);
  const invalidate = useThree((state) => state.invalidate);
  // The scale is applied in useFrame, so changing the slider alone would
  // otherwise leave a demand-driven canvas asleep.
  useEffect(() => invalidate(), [invalidate, pixels, fit]);
  useFrame(({ camera, size }) => {
    const pixelsPerUnit =
      (size.height * camera.projectionMatrix.elements[5]) /
      ("isOrthographicCamera" in camera && camera.isOrthographicCamera
        ? 2
        : 2 * camera.position.length());

    const fitScale = fit * Math.min(1, (size.width / size.height) * 0.8);
    frame.current?.scale.setScalar(pixels ? pixels / pixelsPerUnit : fitScale);
  }, -0.5);

  return <group ref={frame}>{children}</group>;
}

export default function ModelBrowser({ photos }: { photos: string[] }) {
  const [selected, setSelected] = useState(categories[0].items[0]);
  const [level, setLevel] = useState<Level>("Close");
  const [registration, setRegistration] = useState(0);
  const item = selected.variants?.[registration] ?? selected;

  const choices =
    selected.variants?.map((v) => v.name) ?? selected.registrations;

  const [gear, setGear] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [wire, setWire] = useState(false);
  const [query, setQuery] = useState("");

  const [photo, setPhoto] = useState(0);
  const [reset, setReset] = useState(0);
  const [view, setView] = useState<"orbit" | "side" | "top">("orbit");

  function changeView(next: typeof view) {
    setView(next === view ? "orbit" : next);
    setReset((r) => r + 1);
  }

  const [actual, setActual] = useState(false);
  const [requestedLength, setRequestedLength] = useState(item.thresholds[0]);
  const maxLength = Math.max(...item.thresholds) + 40;
  const lengthPx = Math.min(requestedLength, maxLength);

  const availableLevels =
    item.thresholds.length === 2
      ? levels.filter((mode) => mode !== "Low")
      : levels;

  const [dpr, setDpr] = useState(1);
  const pixels = actual ? lengthPx : undefined;

  const bake =
    level === "Far"
      ? item.bakeInfo?.((pixels ?? item.thresholds[0]) * dpr)
      : undefined;

  const [dark, setDark] = useState(
    () => matchMedia("(prefers-color-scheme: dark)").matches
  );

  useEffect(() => {
    const theme = matchMedia("(prefers-color-scheme: dark)");
    const update = () => setDark(theme.matches);
    theme.addEventListener("change", update);

    return () => theme.removeEventListener("change", update);
  }, []);

  const model = useMemo(
    () => item.build(level, gear, registration),
    [item, level, gear, registration]
  );

  useEffect(() => () => model.dispose?.(), [model]);

  const slug = item.reference
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replaceAll(" ", "-");

  const term = normalize(query);

  const matches = categories.flatMap(({ name, items }) => {
    const filtered = items.filter((entry) =>
      normalize(entry.name + " " + (entry.search ?? "")).includes(term)
    );

    // Match ICAO codes before substrings such as C130 inside EC130.
    if (term) {
      const exact = (entry: PreviewModel) =>
        normalize(entry.code ?? "") === term || exactVariant(entry, term) >= 0;

      filtered.sort((a, b) => Number(exact(b)) - Number(exact(a)));
    }

    return filtered.length ? [{ name, items: filtered }] : [];
  });

  const references = photos.filter((file) => file.toLowerCase().includes(slug));

  return (
    <main className={styles.viewer}>
      <aside>
        <small>Wellington Harbour</small>
        <h1>Models</h1>
        <nav>
          <input
            className={styles.filter}
            type="search"
            aria-label="Filter models"
            placeholder="Name, type or registration"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {!matches.length && <p>No matching models</p>}
          {matches.map(({ name, items }) => (
            <div key={name}>
              <h3>{name}</h3>
              {items.map((entry) => (
                <button
                  key={entry.name}
                  aria-pressed={entry === selected}
                  onClick={() => {
                    setSelected(entry);

                    if (level === "Low" && entry.thresholds.length === 2)
                      setLevel("Medium");
                    setPhoto(0);
                    setGear(false);

                    const exact = exactVariant(entry, term);

                    const index =
                      exact >= 0
                        ? exact
                        : entry.variants
                          ? entry.variants.findIndex((variant) =>
                              normalize(
                                variant.name + " " + (variant.search ?? "")
                              ).includes(term)
                            )
                          : entry.registrations?.findIndex((code) =>
                              normalize(code).includes(term)
                            );

                    setRegistration(Math.max(0, index ?? 0));
                  }}
                >
                  {entry.name}
                  <span>
                    {entry.variants
                      ? entry.variants.length + " variants"
                      : entry.length + " m"}
                  </span>
                </button>
              ))}
            </div>
          ))}
        </nav>
        {references.length > 0 && (
          <figure>
            <img
              alt={item.name + " reference"}
              src={
                "/api/model-reference?file=" +
                encodeURIComponent(references[photo])
              }
            />
            <figcaption>
              Reference{" "}
              {references.map((file, i) => (
                <button
                  key={file}
                  aria-pressed={i === photo}
                  onClick={() => setPhoto(i)}
                >
                  {i + 1}
                </button>
              ))}
            </figcaption>
          </figure>
        )}
      </aside>
      <section>
        <header>
          <div>
            <h2>{item.name}</h2>
            <small>
              {item.length} × {item.width} m ·{" "}
              {model.triangles.toLocaleString("en-NZ")} triangles
            </small>
            {item.sharedWith && <small>Shared with {item.sharedWith}</small>}
            {item.drawing && (
              <small>
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href={item.drawing.url}
                >
                  {item.drawing.name} drawing ↗
                </a>
              </small>
            )}
            {bake && (
              <small>
                {bake.size} × {bake.size} · {bake.views} baked views
              </small>
            )}
          </div>
          <div className={styles.controls}>
            {availableLevels.map((mode) => (
              <button
                key={mode}
                aria-pressed={level === mode}
                onClick={() => setLevel(mode)}
              >
                {mode}
              </button>
            ))}
            <button aria-pressed={actual} onClick={() => setActual(!actual)}>
              Actual size
            </button>
            {actual && (
              <label className={styles.length}>
                <input
                  type="range"
                  aria-label="Projected length in CSS pixels"
                  min="8"
                  max={maxLength}
                  value={lengthPx}
                  onChange={(e) =>
                    setRequestedLength(e.currentTarget.valueAsNumber)
                  }
                />
                <output>{lengthPx} px</output>
              </label>
            )}
          </div>
        </header>
        <Canvas
          key={reset}
          frameloop="demand"
          dpr={[1, 1.5]}
          onCreated={({ viewport }) => setDpr(viewport.dpr)}
          orthographic={view !== "orbit"}
          camera={{
            position:
              view === "side"
                ? [-3.6, 0, 0]
                : view === "top"
                  ? [0, 3.6, 0.0001]
                  : [-1.22, 0.41, -0.64],
            fov: 35,
            near: 0.005,
            far: 100,
          }}
          gl={async (props) => {
            const renderer = new WebGPURenderer({
              // SAFETY: R3F and WebGPU accept the same canvas options,
              // though they declare OffscreenCanvas against different types.
              ...(props as any),
              antialias: true,
              forceWebGL: new URLSearchParams(location.search).has("webgl"),
            });

            await renderer.init();

            return renderer;
          }}
        >
          <color
            attach="background"
            args={[dark ? (item.airborne ? "#535353" : "#212121") : "#d4d4d4"]}
          />
          <hemisphereLight intensity={1.65} groundColor="#ababab" />
          <directionalLight position={[-3, 6, -4]} intensity={2.2} />
          <Frame
            fit={
              view === "top"
                ? Math.min(
                    item.scale,
                    item.planCentre ? 0.56 : 0.7,
                    (0.71 * item.length) / item.width
                  )
                : item.scale
            }
            pixels={pixels}
          >
            <group
              scale={1 / item.length}
              position={[
                0,
                -item.centre,
                view === "top" ? -(item.planCentre ?? 0) : 0,
              ]}
            >
              {model.draw(wire, pixels, rolling)}
              {!item.airborne && (
                <mesh rotation={[-Math.PI / 2, 0, 0]}>
                  <planeGeometry
                    args={[item.length * 500, item.length * 500]}
                  />
                  {item.wheels && !wire ? (
                    <VehicleFloor item={item} dark={dark} />
                  ) : (
                    <meshStandardMaterial
                      color={dark ? "#323232" : "#8d8d8d"}
                    />
                  )}
                </mesh>
              )}
            </group>
          </Frame>
          <OrbitControls
            makeDefault
            enableZoom={!actual}
            enablePan={!actual}
            minDistance={0.1}
            maxDistance={10}
            minZoom={1}
            maxPolarAngle={item.airborne ? Math.PI : Math.PI * 0.5}
          />
        </Canvas>
        <footer>
          <small>
            Drag to orbit ·{" "}
            {actual ? "Slider adjusts length" : "Scroll to zoom"} · LODs at{" "}
            {item.thresholds.join(" / ")} px
          </small>
          <div>
            {choices && (
              <select
                aria-label={selected.variants ? "Variant" : "Registration"}
                value={registration}
                onChange={(e) => {
                  setRegistration(Number(e.target.value));
                  setPhoto(0);
                }}
              >
                {choices.map((reg, i) => (
                  <option key={reg} value={i}>
                    {reg}
                  </option>
                ))}
              </select>
            )}
            {item.wheels && level === "Close" && (
              <button
                aria-pressed={rolling}
                onClick={() => setRolling(!rolling)}
              >
                Spin wheels
              </button>
            )}
            {item.retracts && level !== "Far" && (
              <button aria-pressed={gear} onClick={() => setGear(!gear)}>
                Gear
              </button>
            )}
            <button aria-pressed={wire} onClick={() => setWire(!wire)}>
              Wireframe
            </button>
            <button
              aria-pressed={view === "side"}
              onClick={() => changeView("side")}
            >
              Side view
            </button>
            <button
              aria-pressed={view === "top"}
              onClick={() => changeView("top")}
            >
              Top view
            </button>
            <button
              onClick={() => {
                setView("orbit");
                setActual(false);
                setReset(reset + 1);
              }}
            >
              Reset view
            </button>
          </div>
        </footer>
      </section>
    </main>
  );
}
