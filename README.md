# wherzit

A geography quiz on a 3D globe (MapLibre GL JS 6). It is also a showcase of live range reads: the quiz data is never bundled. The browser reads FieldMaps GeoParquet and PMTiles directly from [Source Cooperative](https://source.coop) with HTTP range requests, and an "under the hood" panel shows each request as it happens.

## Setup

```sh
fnm install   # first time only: installs the Node version pinned in the repo
fnm use
pnpm i
```

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Vite dev server |
| `pnpm test` | Unit tests (offline, uses recorded fixtures) |
| `pnpm test:live` | Live tests against Source Cooperative (needs network) |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm build` | Static site in `dist/`. `base` is `./`, so it works under any sub-path |
| `pnpm preview` | Serve `dist/` locally |

Regenerate the test fixtures (parquet selection file and sample vector tiles) with `node scripts/record-fixtures.mjs`.

## Data sources and licences

- Boundaries and attributes: [FieldMaps](https://fieldmaps.io) ADM0 (U.S. Department of State data), CC0, served by Source Cooperative.
- Satellite imagery: Esri World Imagery (Esri, Maxar, Earthstar Geographics).
- Terrain: AWS Terrain Tiles (Mapzen/Nextzen, USGS, NASA).
- Optional labels: OpenFreeMap vector tiles, data (c) OpenStreetMap contributors (ODbL).

Attribution is shown on the map via MapLibre's attribution control.

## Why targets come from the points file

Quiz targets are selected from the small label-points GeoParquet (about 23 KB), not the polygon GeoParquet. We measured reading just the four needed columns (`adm0_id`, `adm0_name`, `region1_nm`, `status_nm`) from the polygons file with `pnpm test:live`: 341 requests, 888,006 bytes (0.89 MB), 5.19 s wall time. The rule was "more than 3 s or more than 5 MB means select from the points file", and the polygons read exceeded the time limit. The points file carries the same ids and attributes (a test checks that its `adm0_id` values match the ids in the polygon tiles). The polygon PMTiles are still used for drawing and for hit-testing guesses. See `src/config/sources.ts`.
