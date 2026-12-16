import { useEffect, useRef, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three/webgpu";

interface Measurement {
  height: number;
  pixels: number;
  dpr: number;
}

// The frame spans one unit along the asset's reference axis. Invert the
// centre-of-view projection, leaving the foreshortening to the camera.
export function PreviewFrame({
  children,
  primary,
  comparison,
  reverse,
  pixels,
  fit,
  measure,
}: {
  children: ReactNode;
  primary: ReactNode;
  comparison?: ReactNode;
  reverse: boolean;
  pixels?: number;
  fit: number;
  measure: (measurement: Measurement) => void;
}) {
  const frame = useRef<Group>(null);
  const first = useRef<Group>(null);
  const second = useRef<Group>(null);
  const camera = useThree((s) => s.camera);
  const height = useThree((s) => s.size.height);
  const invalidate = useThree((s) => s.invalidate);
  const previous = useRef<Measurement | null>(null);

  useEffect(() => {
    if ("isOrthographicCamera" in camera && camera.isOrthographicCamera) {
      camera.zoom = height * 1.15;
      camera.updateProjectionMatrix();
    }
  }, [camera, height]);

  useEffect(() => invalidate(), [invalidate, pixels, fit, comparison, reverse]);

  useFrame(({ camera, size, viewport }) => {
    const pixelsPerUnit =
      (size.height * camera.projectionMatrix.elements[5]) /
      ("isOrthographicCamera" in camera && camera.isOrthographicCamera
        ? 2
        : 2 * camera.position.length());

    const width = comparison ? size.width / 2 : size.width;
    const fitScale = fit * Math.min(1, (width / size.height) * 0.8);
    const scale = pixels ? pixels / pixelsPerUnit : fitScale;
    frame.current?.scale.setScalar(scale);

    const target = pixels ?? Math.round(scale * pixelsPerUnit);
    const last = previous.current;

    if (
      last?.height !== size.height ||
      last.dpr !== viewport.dpr ||
      last.pixels !== target
    ) {
      previous.current = {
        height: size.height,
        pixels: target,
        dpr: viewport.dpr,
      };
      measure(previous.current);
    }
  }, -0.5);

  // Both halves see the same lens, camera, lighting, floor and pose.
  // Centre-crop the horizontal field only. Moving two models apart in
  // one perspective view would show different faces of each impostor.
  useFrame(({ camera, gl, scene, size }) => {
    const a = first.current;
    const b = second.current;

    if (!a || !b) {
      gl.render(scene, camera);

      return;
    }

    const { width, height } = size;
    const autoClearColor = gl.autoClearColor;

    try {
      camera.setViewOffset(width, height, width / 4, 0, width / 2, height);
      b.visible = false;
      gl.setViewport(reverse ? width / 2 : 0, 0, width / 2, height);
      gl.render(scene, camera);

      a.visible = false;
      b.visible = true;
      gl.autoClearColor = false;
      gl.setViewport(reverse ? 0 : width / 2, 0, width / 2, height);
      gl.render(scene, camera);
    } finally {
      a.visible = true;
      b.visible = false;
      gl.autoClearColor = autoClearColor;
      gl.setViewport(0, 0, width, height);
      camera.clearViewOffset();
    }
  }, 1);

  return (
    <group ref={frame}>
      <group ref={first}>{primary}</group>
      {comparison && <group ref={second}>{comparison}</group>}
      {children}
    </group>
  );
}
