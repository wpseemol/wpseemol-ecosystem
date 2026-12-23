import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

/** GET `path` on mount / when `path` changes; `reload()` refetches. */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(Boolean(path));
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!path) return;
    let alive = true;
    setLoading(true);
    apiFetch<T>(path)
      .then((d) => {
        if (!alive) return;
        setData(d);
        setError("");
      })
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : "Request failed"))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [path, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading, reload };
}
