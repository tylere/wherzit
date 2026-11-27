import * as maplibregl from 'maplibre-gl'
// `?url` makes Vite serve this file in dev and emit it as an asset in the build. The worker bundle is
// self-contained (no imports), so it works as a standalone asset.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'

// MapLibre 6 otherwise resolves its worker relative to its own module URL, which does not exist once Vite
// pre-bundles (dev) or chunks (build) maplibre-gl. Must run before the first Map is created.
export function configureMaplibreWorker(): void {
  maplibregl.setWorkerUrl(workerUrl)
}
