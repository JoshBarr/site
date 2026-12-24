import { useEffect, useState, type ReactNode } from "react";
import { track } from "../loading";
import { fetchPack, type Models } from "./modelPack";

/** Load each animated assembly independently. A failed download leaves
 * its siblings intact. Children own the meshes they create from the pack. */
export function PreparedModels<T = null>({
  url,
  children,
}: {
  url: string;
  children: (models: Models<T>) => ReactNode;
}) {
  const loaded = useModels<T>(url);

  return loaded ? children(loaded) : null;
}

export function useModels<T = null>(url?: string) {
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

    track(fetchPack<T>(url, signal)).then(
      (models) => {
        if (!signal.aborted) setLoaded({ url, models });
      },
      (error) => {
        if (!signal.aborted) console.error("[models]", error);
      }
    );

    return () => controller.abort();
  }, [url]);

  return loaded && loaded.url === url ? loaded.models : null;
}
