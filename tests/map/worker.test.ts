import { expect, test } from 'vitest'
import * as maplibregl from 'maplibre-gl'
import { configureMaplibreWorker } from '../../src/map/worker'

// MapLibre 6 locates its worker with new URL('./maplibre-gl-worker.mjs', import.meta.url). Under Vite
// (pre-bundled deps in dev, hashed chunks in build) that file is not next to the bundled maplibre code, so
// the worker fails to load and the map never fires 'load'. The app must point MapLibre at a worker URL
// that Vite serves/emits.
test('points MapLibre at the bundled worker file', () => {
  configureMaplibreWorker()
  expect(maplibregl.getWorkerUrl()).toMatch(/maplibre-gl-worker\.mjs/)
})
