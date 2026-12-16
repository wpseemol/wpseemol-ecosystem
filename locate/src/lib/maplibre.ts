let configured = false;

/** MapLibre's default worker URL breaks under Next/Turbopack — pin a local worker. */
export async function ensureMapLibreWorker() {
  if (configured || typeof window === "undefined") return;
  const { setWorkerUrl } = await import("maplibre-gl");
  setWorkerUrl("/workers/maplibre-gl-worker.mjs");
  configured = true;
}
