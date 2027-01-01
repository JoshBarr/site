import { useEffect, useState, type ReactNode } from "react";
import { track } from "../loading";
import { fetchPack, type Models } from "./modelPack";

/** Load each animated assembly independently. A failed download leaves
 * its siblings intact. Children own the meshes they create from the pack. */
export function PreparedModels<T = null>({
  url,
  load,
  children,
}: {
  url: string;
  load?: typeof fetchPack;
  children: (models: Models<T>) => ReactNode;
}) {
  const loaded = useModels<T>(url, load);

  return loaded ? children(loaded) : null;
}

/** `load` is for a pack with something in it that has to be decoded. */
export function useModels<T = null>(url?: string, load = fetchPack) {
  const [loaded, setLoaded] = useState<{
    url: string;
    models: Models<T>;
  } | null>(null);

  useEffect(() => {
    if (!url) {
      setLoaded(null);

      return;
    }

    const controller = new AbortController();
    const { signal } = controller;

    track(load<T>(url, signal)).then(
      (models) => {
        if (!signal.aborted) setLoaded({ url, models });
      },
      (error) => {
        if (!signal.aborted) console.error("[models]", error);
      }
    );

    return () => controller.abort();
  }, [url, load]);

  return loaded && loaded.url === url ? loaded.models : null;
}
