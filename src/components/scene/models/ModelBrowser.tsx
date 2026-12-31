import { PreviewResources } from "../renderer";
import { useMemo, useCallback, useState, useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { WebGPURenderer } from "three/webgpu";
import { aircraftPreviews } from "../flights/AircraftPreview";
import { shelterPreviews } from "../traffic/ShelterPreview";
import { vehiclePreviews, VehicleFloor } from "../traffic/VehiclePreview";
import { shipPreviews } from "../vessels/ShipPreview";
import { kanukaPreview } from "../trees/TreePreview";
import { bushPreview } from "../vegetation/BushPreview";
import { plantPreviews } from "../vegetation/PlantPreview";
import {
  PreviewLights,
  PreviewFacade,
  type PreviewLightMode,
  type PreviewSky,
} from "../lighting/PreviewLights";
import { transitPreviews } from "./TransitPreview";
import { PreviewFrame } from "./PreviewFrame";
import {
  adjacent,
  detailName,
  levelsFor,
  previewAngle,
  previewFov,
  type Detail,
  type PreviewModel,
  type Residency,
} from "./preview";
import styles from "./ModelBrowser.module.css";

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
  { name: "Public transport", items: transitPreviews },
  { name: "Bus shelters", items: shelterPreviews },
  { name: "Plants", items: [...plantPreviews, bushPreview, kanukaPreview] },
];

function useDrawing(
  item: PreviewModel,
  level: Detail | undefined,
  gear: boolean,
  registration: number
) {
  const model = useMemo(
    () =>
      level && level !== "Hidden"
        ? item.build(level, gear, registration)
        : null,
    [item, level, gear, registration]
  );

  useEffect(() => () => model?.dispose?.(), [model]);

  const [last, setLast] = useState<{
    model: typeof model;
    status: Residency;
  }>();

  const report = useCallback(
    (status: Residency) => {
      setLast((previous) => {
        if (
          previous?.model === model &&
          previous.status.drawn === status.drawn &&
          previous.status.state === status.state &&
          previous.status.frame === status.frame &&
          previous.status.triangles === status.triangles &&
          previous.status.layers?.join() === status.layers?.join()
        )
          return previous;

        return { model, status };
      });
    },
    [model]
  );

  return {
    model,
    report,
    status: last?.model === model ? last.status : undefined,
  };
}

function Readout({
  item,
  level,
  drawing,
  requested = [level],
  pixels,
  dpr,
}: {
  item: PreviewModel;
  level: Detail;
  drawing: ReturnType<typeof useDrawing>;
  requested?: readonly Detail[];
  pixels: number;
  dpr: number;
}) {
  const names = (levels: readonly Detail[]) =>
    levels.map((id) => detailName(item, id)).join(" + ");

  const bake = requested.includes("Far")
    ? item.bakeInfo?.(pixels * dpr)
    : undefined;

  const { model, status } = drawing;
  const triangles = status?.triangles ?? model?.triangles ?? 0;
  const wanted = names(requested);
  const drawn = status ? names(status.layers ?? [status.drawn]) : undefined;

  return (
    <small>
      Requested {wanted}
      {bake && " · " + bake.size + " px atlas"}
      <br />
      Drawn {drawn ?? (bake ? "…" : wanted)}
      {status?.frame && " · " + status.frame + " px"}
      {drawn && drawn !== wanted && " fallback"}
      {(!bake || status) &&
        " · " + triangles.toLocaleString("en-NZ") + " triangles"}
      {bake && (
        <>
          <br />
          {status?.state === "error"
            ? "Atlas unavailable"
            : status?.state !== "ready"
              ? "Loading atlas…"
              : bake.views + " baked views"}
        </>
      )}
      {!bake && status && status.state !== "ready" && (
        <>
          <br />
          {status.state === "loading"
            ? "Loading paint…"
            : "Paint unavailable · vertex colours"}
        </>
      )}
    </small>
  );
}

export default function ModelBrowser({ photos }: { photos: string[] }) {
  const [selected, setSelected] = useState(categories[0].items[0]);
  const [manual, setManual] = useState<Detail>("Close");
  const [automatic, setAutomatic] = useState(false);
  const [compare, setCompare] = useState(false);
  const [mode, setMode] = useState<PreviewLightMode>("directional");
  const [sky, setSky] = useState<PreviewSky>("low");
  const [azimuth, setAzimuth] = useState(300);
  const [facade, setFacade] = useState(false);
  const [ratio, setRatio] = useState(0);
  const [measurement, measure] = useState({ height: 800, pixels: 300, dpr: 1 });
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
  const [requestedLength, setRequestedLength] = useState(32);
  const { height, dpr } = measurement;
  const angle = previewAngle(height);

  const thresholds =
    item.thresholds instanceof Function
      ? item.thresholds(angle)
      : item.thresholds;

  const maxLength = Math.max(120, ...thresholds.map(Math.ceil)) + 40;
  const minLength = item.plant ? 2 : 8;
  const lengthPx = Math.max(minLength, Math.min(requestedLength, maxLength));
  const pixels = actual ? lengthPx : measurement.pixels;
  const availableLevels = levelsFor(item);
  const distance = item.length / (pixels * angle);
  const requested = automatic ? item.overlap?.(distance) : undefined;

  const level =
    requested?.[0] ??
    (automatic && item.select ? item.select(pixels, angle) : manual);

  const neighbour = compare ? adjacent(availableLevels, level) : undefined;
  const showFacade = item.plant && facade;

  const [dark, setDark] = useState(
    () => matchMedia("(prefers-color-scheme: dark)").matches
  );

  useEffect(() => {
    const theme = matchMedia("(prefers-color-scheme: dark)");
    const update = () => setDark(theme.matches);
    theme.addEventListener("change", update);

    return () => theme.removeEventListener("change", update);
  }, []);

  // The same pair can trade sides as the slider crosses a cut. Keep the
  // draws in detail order so resident cards, paint and meshes stay mounted.
  const reverse =
    !item.overlap &&
    neighbour !== undefined &&
    availableLevels.indexOf(neighbour) < availableLevels.indexOf(level);

  const first = useDrawing(
    item,
    reverse ? neighbour : level,
    gear,
    registration
  );

  const second = useDrawing(
    item,
    reverse ? level : neighbour,
    gear,
    registration
  );

  const origin: [number, number, number] = [
    0,
    -item.centre,
    showFacade ? -0.35 : view === "top" ? -(item.planCentre ?? 0) : 0,
  ];

  const fit = showFacade
    ? 0.35
    : view === "top"
      ? Math.min(
          item.scale,
          item.planCentre ? 0.56 : 0.7,
          (0.71 * item.length) / item.width
        )
      : item.scale;

  function draw(drawing: ReturnType<typeof useDrawing>) {
    return (
      <group scale={1 / item.length} position={origin}>
        {drawing.model?.draw(
          wire,
          pixels,
          rolling,
          drawing.report,
          requested && drawing === first ? distance : undefined
        )}
      </group>
    );
  }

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

                    if (!levelsFor(entry).includes(manual))
                      setManual(
                        manual === "Low" && entry.wheels ? "Medium" : "Close"
                      );

                    if (!entry.select && !entry.overlap) setAutomatic(false);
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
              {item.length} × {item.width} m · {dpr}× DPR
              {item.plant && actual && " · " + distance.toFixed(1) + " m away"}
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
          </div>
          <div className={styles.controls}>
            {(item.select || item.overlap) && (
              <button
                aria-pressed={automatic}
                onClick={() => {
                  setManual(level);
                  setAutomatic(!automatic);
                  setActual(true);
                }}
              >
                Auto
              </button>
            )}
            {availableLevels.map((mode) => (
              <button
                key={mode}
                aria-pressed={!automatic && level === mode}
                onClick={() => {
                  setManual(mode);
                  setAutomatic(false);
                }}
              >
                {detailName(item, mode)}
              </button>
            ))}
            <button aria-pressed={compare} onClick={() => setCompare(!compare)}>
              Compare
            </button>
            <button
              aria-pressed={actual}
              onClick={() => {
                if (actual) {
                  setManual(level);
                  setAutomatic(false);
                }

                setActual(!actual);
              }}
            >
              Actual size
            </button>
            {actual && (
              <label className={styles.length}>
                <input
                  type="range"
                  aria-label="Projected length in CSS pixels"
                  min={minLength}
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
        <div className={styles.readouts} aria-live="polite">
          <Readout
            item={item}
            level={level}
            requested={requested}
            drawing={reverse ? second : first}
            pixels={pixels}
            dpr={dpr}
          />
          {neighbour && (
            <Readout
              item={item}
              level={neighbour}
              drawing={reverse ? first : second}
              pixels={pixels}
              dpr={dpr}
            />
          )}
        </div>
        <div className={styles.stage}>
          {neighbour && <div className={styles.divider} />}
          <Canvas
            key={reset}
            frameloop="demand"
            dpr={ratio || [1, 1.5]}
            orthographic={view !== "orbit"}
            camera={{
              position:
                view === "side"
                  ? [-3.6, 0, 0]
                  : view === "top"
                    ? [0, 3.6, 0.0001]
                    : [-1.22, 0.41, -0.64],
              fov: previewFov,
              near: 0.005,
              far: 100,
            }}
            gl={async (props) => {
              const renderer = new WebGPURenderer({
                // SAFETY: R3F and WebGPU accept the same canvas options,
                // though they declare OffscreenCanvas against different types.
                ...(props as any),
                // Coverage belongs to the samples within the opaque stage.
                // The page behind the canvas must not show through leaves.
                alpha: false,
                antialias: true,
                forceWebGL: new URLSearchParams(location.search).has("webgl"),
              });

              await renderer.init();

              return renderer;
            }}
          >
            <color
              attach="background"
              args={[
                dark ? (item.airborne ? "#535353" : "#212121") : "#d4d4d4",
              ]}
            />
            <PreviewResources />
            <PreviewLights
              mode={mode}
              sky={sky}
              azimuth={azimuth}
              reflections={transitPreviews.includes(item)}
            />
            <PreviewFrame
              primary={draw(first)}
              comparison={neighbour && draw(second)}
              reverse={reverse}
              measure={measure}
              fit={fit}
              pixels={actual ? pixels : undefined}
            >
              <group scale={1 / item.length} position={origin}>
                {showFacade && (
                  <group
                    position={[0, 0, item.length * 1.1]}
                    scale={item.length}
                  >
                    <PreviewFacade />
                  </group>
                )}
                {!item.airborne && (
                  <mesh rotation={[-Math.PI / 2, 0, 0]}>
                    <planeGeometry
                      args={[item.length * 500, item.length * 500]}
                    />
                    {item.contacts && !wire ? (
                      <VehicleFloor item={item} dark={dark} />
                    ) : (
                      <meshStandardMaterial
                        color={dark ? "#323232" : "#8d8d8d"}
                      />
                    )}
                  </mesh>
                )}
              </group>
            </PreviewFrame>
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
        </div>
        <footer>
          <small>
            Drag to orbit ·{" "}
            {actual ? "Slider adjusts length" : "Scroll to zoom"} · LODs at{" "}
            {thresholds.map((v) => Number(v.toFixed(2))).join(" / ")} px
          </small>
          <div>
            <select
              aria-label="Lighting"
              value={mode}
              onChange={(e) => {
                const next = e.target.value;

                if (
                  next === "studio" ||
                  next === "hemisphere" ||
                  next === "directional"
                )
                  setMode(next);
              }}
            >
              <option value="studio">Studio</option>
              <option value="hemisphere">Hemisphere</option>
              <option value="directional">Directional</option>
            </select>
            {mode !== "studio" && (
              <>
                <select
                  aria-label="Sky"
                  value={sky}
                  onChange={(e) => {
                    const next = e.target.value;

                    if (
                      next === "low" ||
                      next === "noon" ||
                      next === "overcast"
                    )
                      setSky(next);
                  }}
                >
                  <option value="low">Low sun</option>
                  <option value="noon">Noon</option>
                  <option value="overcast">Overcast</option>
                </select>
                {sky !== "overcast" && (
                  <button onClick={() => setAzimuth((azimuth + 90) % 360)}>
                    Sun {azimuth}° ↻
                  </button>
                )}
              </>
            )}
            {item.plant && (
              <button aria-pressed={facade} onClick={() => setFacade(!facade)}>
                Façade
              </button>
            )}
            <select
              aria-label="Pixel ratio"
              value={ratio}
              onChange={(e) => setRatio(Number(e.target.value))}
            >
              <option value={0}>Auto DPR</option>
              <option value={1}>1× DPR</option>
              <option value={1.5}>1.5× DPR</option>
              <option value={2}>2× DPR</option>
            </select>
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
                setAutomatic(false);
                setManual("Close");
                setCompare(false);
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
