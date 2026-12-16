import { useEffect, useState } from "react";
import { TextureLoader, type Texture } from "three/webgpu";
import type { Detail, Report } from "./preview";

// A comparison shares one paint sheet across both meshes. A slow or absent
// sheet mustn't suspend the canvas and hide a perfectly usable geometry.
export function previewPaint(url: string) {
  let request: Promise<Texture | null> | undefined;
  let users = 0;

  return function usePaint(drawn: Detail, triangles: number, report: Report) {
    const [map, setMap] = useState<Texture | null>();

    useEffect(() => {
      let current = true;
      users++;
      request ??= new TextureLoader().loadAsync(url).catch(() => null);

      void request.then((texture) => {
        if (current) setMap(texture);
      });

      return () => {
        current = false;

        if (--users === 0) {
          void request?.then((texture) => texture?.dispose());
          request = undefined;
        }
      };
    }, []);

    useEffect(() => {
      report({
        drawn,
        triangles,
        state: map === undefined ? "loading" : map ? "ready" : "error",
      });
    }, [drawn, triangles, report, map]);

    return map ?? undefined;
  };
}
