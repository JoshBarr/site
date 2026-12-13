import { useMemo, useRef, useState, useEffect, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { WebGPURenderer, type Group } from "three/webgpu";
import { shipPreviews } from "../vessels/ShipPreview";
import styles from "./ModelBrowser.module.css";

const levels = ["Close", "Medium", "Low", "Far"] as const;

type Level = (typeof levels)[number];

export interface PreviewModel {
  name: string;
  reference: string;
  length: number;
  width: number;
  centre: number;
  scale: number;
  thresholds: [number, number, number];
  bakeInfo?: (renderedPixels: number) => { size: number; views: number };
  build: (level: Level) => {
    triangles: number;
    draw: (wire: boolean, pixels?: number) => ReactNode;
    dispose?: () => void;
  };
}

const categories = [{ name: "Ships", items: shipPreviews }];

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
  const invalidate = useThree((state) => state.invalidate);
  // The scale is applied in useFrame, so changing the slider alone would
  // otherwise leave a demand-driven canvas asleep.
  useEffect(() => invalidate(), [invalidate, pixels, fit]);
  useFrame(({ camera, size }) => {
    const pixelsPerUnit =
      (size.height * camera.projectionMatrix.elements[5]) /
      (2 * camera.position.length());

    frame.current?.scale.setScalar(
      pixels
        ? pixels / pixelsPerUnit
        : fit * Math.min(1, (size.width / size.height) * 0.8)
    );
  }, -0.5);

  return <group ref={frame}>{children}</group>;
}

export default function ModelBrowser({ photos }: { photos: string[] }) {
  const [item, setItem] = useState(categories[0].items[0]);
  const [level, setLevel] = useState<Level>("Close");
  const [wire, setWire] = useState(false);
  const [photo, setPhoto] = useState(0);
  const [reset, setReset] = useState(0);
  const [side, setSide] = useState(false);
  const [actual, setActual] = useState(false);
  const [lengthPx, setLengthPx] = useState(item.thresholds[0]);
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

  const model = useMemo(() => item.build(level), [item, level]);
  useEffect(() => () => model.dispose?.(), [model]);

  const slug = item.reference
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replaceAll(" ", "-");

  const references = photos.filter((file) => file.toLowerCase().includes(slug));

  return (
    <main className={styles.viewer}>
      <aside>
        <small>Wellington Harbour</small>
        <h1>Models</h1>
        <nav>
          {categories.map(({ name, items }) => (
            <div key={name}>
              <h3>{name}</h3>
              {items.map((entry) => (
                <button
                  key={entry.name}
                  aria-pressed={entry === item}
                  onClick={() => {
                    setItem(entry);
                    setPhoto(0);
                  }}
                >
                  {entry.name}
                  <span>{entry.length} m</span>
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
            {bake && (
              <small>
                {bake.size} × {bake.size} · {bake.views} baked views
              </small>
            )}
          </div>
          <div className={styles.controls}>
            {levels.map((mode) => (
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
                  max={item.thresholds[2] + 40}
                  value={lengthPx}
                  onChange={(e) => setLengthPx(e.currentTarget.valueAsNumber)}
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
          camera={{
            position: side ? [-3.6, 0.05, 0] : [-1.22, 0.41, -0.64],
            fov: side ? 14 : 35,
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
          <color attach="background" args={[dark ? "#212121" : "#d4d4d4"]} />
          <hemisphereLight intensity={1.65} groundColor="#ababab" />
          <directionalLight position={[-3, 6, -4]} intensity={2.2} />
          <Frame fit={item.scale} pixels={pixels}>
            <group scale={1 / item.length} position={[0, -item.centre, 0]}>
              {model.draw(wire, pixels)}
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[item.length * 500, item.length * 500]} />
                <meshStandardMaterial color={dark ? "#323232" : "#8d8d8d"} />
              </mesh>
            </group>
          </Frame>
          <OrbitControls
            makeDefault
            enableZoom={!actual}
            enablePan={!actual}
            minDistance={0.1}
            maxDistance={10}
            maxPolarAngle={Math.PI * 0.5}
          />
        </Canvas>
        <footer>
          <small>
            Drag to orbit ·{" "}
            {actual ? "Slider adjusts length" : "Scroll to zoom"} · LODs at{" "}
            {item.thresholds.join(" / ")} px
          </small>
          <div>
            <button aria-pressed={wire} onClick={() => setWire(!wire)}>
              Wireframe
            </button>
            <button
              aria-pressed={side}
              onClick={() => {
                setSide(!side);
                setReset(reset + 1);
              }}
            >
              Side view
            </button>
            <button
              onClick={() => {
                setSide(false);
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
