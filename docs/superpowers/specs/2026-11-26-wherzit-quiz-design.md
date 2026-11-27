# wherzit — geography quiz design

Date: 2026-11-26
Status: approved 2026-11-26

## Intent

wherzit is a **showcase for cloud-native geodata** that happens to be a game.
The player pans and zooms a 3D globe to find a series of places (countries
first) as fast as possible. Every piece of quiz data is read **live, at play
time, from large remote files** on Source Cooperative using HTTP range
requests — no server, no database, no pre-baked quiz files. The game makes
that visible: a viewer should come away believing "you can query big public
datasets straight from a static web page."

## Goals

- Map-first UI: a full-screen 3D globe with satellite imagery and terrain,
  in the spirit of `../geolibre-td/terrain/` (keyless public tiles).
- A quiz = **a query against a dataset plus a random selection**, e.g.
  "20 countries in Africa".
- Score = elapsed time plus penalties for wrong guesses and skips.
- Optional hints (country borders, place labels) that are free to use but
  recorded in the result.
- Results shareable via URL; a recipient can replay the identical quiz.
- An "Under the hood" panel showing each remote read: file, bytes fetched,
  file size.
- 100% static files, deployable to any static host.
- **Works on phones and tablets as well as desktop** (user requirement; see
  "Touch and small screens").

## Non-goals (for now)

- Capitals quizzes and watershed quizzes. **Deferred, but the design must let
  them be added as new data sources without changing game logic** (see
  "Extensibility").
- Accounts, leaderboards, any backend.
- Tamper-proof scores. A static site cannot sign a score; URL scores are on
  the honor system.
- User-authored quiz filters (only predefined quizzes in v1).
- Flight-sim style controls. Navigation is ordinary pan / zoom / rotate.

## Anti-goals (would be a failure even if it works)

- Anything that requires a server or database at runtime.
- Copying quiz data into the repo or pre-baking it at build time — that
  defeats the showcase.
- Basemap labels or borders visible by default (they give away answers).

## Constraints

- Static output only.
- Open-source libraries only. **New dependencies require the user's
  confirmation.** Approved set: `maplibre-gl` 6.x, `pmtiles`, `hyparquet`,
  `@mapbox/vector-tile`, `pbf` (direct dep so pnpm allows importing it),
  `fzstd` (FieldMaps parquet columns are ZSTD-compressed; hyparquet alone
  reads only snappy/uncompressed), and dev tools `vite`, `vitest`,
  `typescript` (user chose TypeScript, 2026-11-26).
  Anything else must be asked about first.
- Project tooling: pnpm with a committed lockfile; Node version pinned via
  `.nvmrc` (managed by fnm on the user's machine).
- Bugs get a reproducing test first (user's standing rule).

## Approaches considered

1. **Single static page, CDN imports, no build** (like geolibre-td).
   Lightest and most "just files", but no lockfile and awkward unit testing.
2. **Same libraries, Vite + pnpm build, vitest tests.** Output is still static.
   Lockfile and proper tests for the logic that must be exact.
3. **DuckDB-WASM as query engine.** Real SQL in the "under the hood" panel,
   but by far the heaviest download (package is ~149 MB unpacked) for a job
   that filters ~340 rows on three columns, and it doesn't help the hit test.

**Chosen: 2.** The user values tests, and the core logic (seeded selection,
URL codec, scoring, hit test) is easy to get subtly wrong. The bytes-fetched
panel demonstrates range reads more directly than showing SQL would.

## Data

All from `https://data.source.coop/` — verified to send
`Access-Control-Allow-Origin: *` and to honor `Range` requests (206).

### Countries source: FieldMaps International, CC0, disaggregated view

Base: `https://data.source.coop/fieldmaps/international/cc0/disaggregated/`

| File | Use |
|---|---|
| `adm0-polygons/adm0_polygons.parquet` (~760 MB, 1 row per row group) | Target selection: read only attribute columns |
| `adm0-polygons/adm0_polygons.pmtiles` (z0–12, layer `adm0_polygons`) | Hit test (one tile per guess); borders hint layer; highlighting found countries |
| `adm0-points/adm0_points.parquet` (23 KB, same attributes and ids) | Fallback for selection if reading attribute columns from the big file is too slow (see Risks) |

Relevant columns (present in both parquet and tile attributes): `adm0_id`,
`adm0_name`, `iso3`, `region1_nm` (continent: Africa, Asia, Americas, Europe,
Oceania, Antarctica), `region2_nm` (UN sub-region), `status_nm` (`State`,
`Territory`, `Non-Self-Governing-Territory`, …).

Why this source: it has region and status columns (geoBoundaries CGAZ has
neither), and its PMTiles go to z12 (geoBoundaries' stop at z6).
Why CC0 over ODbL: simpler attribution; never mix the two. Why disaggregated
over humanitarian: disputed areas stay separate features, so clicking in
Western Sahara while looking for Morocco correctly reports "That's Western
Sahara".

Licensing/attribution: "U.S. Department of State, FieldMaps" (CC0).

### Basemap

Reuse the geolibre-td sources: Esri World Imagery (raster), AWS Terrarium DEM
(terrain), OpenFreeMap glyphs/vector tiles for the optional labels layer.
Strip the road/boundary layers; borders hint comes from the FieldMaps tiles
so it matches the quiz geometry exactly. Globe projection with terrain
requires MapLibre ≥ 5.0.0 (per its changelog); use 6.x.

## Game design

### Quiz definition

```
Source {
  id, title, attribution,
  parquetUrl, pmtilesUrl, tileLayer,
  idField,        // e.g. "adm0_id"
  nameField,      // e.g. "adm0_name"
  geometryKind,   // "polygon" now; "point" later for capitals
  hitTest(...)    // polygon: point-in-polygon on the tile under the click
}

Quiz {
  id,             // stable, used in URLs, e.g. "africa-20"
  title,          // "20 countries in Africa"
  source,         // Source id
  where(row),     // e.g. region1_nm == "Africa" && status_nm == "State"
  count,          // 20
  minGuessZoom    // 0 for all current quizzes (was 6; changed 2026-11-27 to allow guessing zoomed out)
}
```

v1 quiz list (builder may adjust titles/counts): 20 in Africa, 20 in Europe,
20 in Asia, 20 in the Americas, 50 worldwide — all `status_nm == "State"`.

### Selection

1. Read `idField`, `nameField` and the filter columns from the parquet.
2. Apply `where`, **sort by `idField`** (stable order independent of file
   layout), then seeded shuffle and take `count`.
3. The seed is a short random value generated at quiz start and carried in
   the URL, so the same `quiz + seed` yields the same targets in the same
   order.

Known limitation (accepted): if FieldMaps publishes a new release that
changes the filtered set, old links may select different targets.

### Play loop

```
┌──────────────────────────────────────────────────────────┐
│ Find: NIGER          3 / 20     ⏱ 01:42  (+20s)   [Skip] │
│                                                          │
│                  3D globe (imagery + terrain)            │
│        "That's Chad, not Niger. +10s"  (toast on miss)   │
│                                                          │
│ [Borders ☐] [Labels ☐]               [Under the hood ▸]  │
└──────────────────────────────────────────────────────────┘
```

- Start screen: pick a quiz. Data loads, then the timer starts when the first
  target is shown (load time excluded).
- Click to guess. Below `minGuessZoom` the click does nothing and the UI says
  "zoom in to guess" (no penalty).
- Correct: the country highlights (stays outlined for the rest of the game),
  advance to the next target. Camera does not move.
- Wrong: toast names what was clicked ("That's Chad"), +10 s. A click on no
  polygon (ocean) is also a miss ("That's open water").
- Skip: +60 s, reveal the skipped country briefly, advance.
- End: results card (time, misses, skips, hints used, final score) with a
  share button; the map shows all guess locations (correct vs wrong).
- Timer does not pause.

### Touch and small screens

Requirement from the user: phones and tablets must work. The specifics below
are the author's proposals.

- **Guessing on touch: tap-to-pin, then confirm.** On touch input, a tap drops
  a pin and shows a "Guess here" button; pressing it submits. Re-tapping moves
  the pin. This keeps an accidental tap at the end of a pan/pinch from costing
  a penalty. Mouse input keeps single-click-to-guess. Pans, pinches and
  rotations must never produce a guess.
- **Layout:** one responsive layout. On narrow screens the top bar compacts
  (target name, progress, timer on one line; Skip as an icon), and the hint
  toggles and "Under the hood" panel move behind a single menu button / bottom
  sheet. Toasts must not cover the pin or the Guess button. Respect safe-area
  insets.
- **Performance:** terrain remains on by default but with a user-facing
  terrain toggle (as in geolibre-td); on small/low-power devices start with
  lower exaggeration. Builder measures on a mid-range phone and adjusts
  defaults.
- **Manual test pass** on iOS Safari (phone + iPad) and Android Chrome in
  addition to desktop browsers.

### Scoring

`score_seconds = elapsed + 10 × misses + 60 × skips` (penalty constants are
the builder's to tune before release, but must be versioned with the URL so
old links keep their meaning).

### Hints

Borders (FieldMaps tile outlines) and labels (OpenFreeMap place labels), both
off by default. Free to toggle. If a hint is **ever on** during a run, it is
recorded in the result and shown with the score ("3:12 with borders").

### Hit test (polygons)

1. On click at zoom `z ≥ minGuessZoom`, take `tz = min(floor(z), 12)` and the
   tile `(tz, x, y)` containing the clicked lng/lat.
2. Fetch that tile with the `pmtiles` library (a range read), decode with
   `@mapbox/vector-tile`, layer `adm0_polygons`.
3. Find the polygon containing the click (own point-in-polygon, handling
   holes and multipolygons); read its `adm0_id`/`adm0_name`.
4. Compare to the current target's id.

Tile size is bounded by construction, so cost doesn't grow with country size.
`minGuessZoom` exists mainly for border accuracy (low-zoom tiles are
simplified) and to discourage blind clicks from the globe view.

### Share URL

State lives in the hash. Two forms:

- Challenge / replay: `#v=1&quiz=africa-20&seed=8f3a`
- Result: `#v=1&quiz=africa-20&seed=8f3a&t=192.4&miss=3&skip=0&hints=2&borders=1`
  (`hints`: Hint-button presses, +5 s each; `borders=1` / `labels=1`: those
  layers were used; each omitted if zero/unused. Renamed 2026-11-27 from
  `nudge=` and `hints=b|l|bl`.)

Score is recomputed from the parts, never stored. Opening a result link
shows the result card with "Play this quiz" (same quiz + seed). `v` versions
the URL format and penalty constants. Unknown or malformed params → start
screen with a gentle message.

### Under the hood panel

Collapsible list of every remote read the app makes for quiz data: purpose
("select targets", "hit test z8/146/112"), file name, bytes fetched, file
size, duration. Instrument by wrapping the fetch used by `hyparquet` and
`pmtiles`. Basemap tile traffic is excluded (it's MapLibre's own).

## Extensibility (capitals, watersheds later)

- A new quiz type = a new `Source` (+ quizzes over it). Game loop, scoring,
  URL, and panel stay unchanged.
- **Point sources (capitals):** `geometryKind: "point"`, hit = click within a
  radius (km or screen pixels) of the target point. Candidate data: the
  Overture-based gazetteer sibling of the geoBoundaries catalog (ODbL) —
  unevaluated.
- **Polygon sources (watersheds):** same tile-based hit test against a
  watershed PMTiles archive. Source not yet chosen.
- Keep the hit-test interface general enough that the result is
  `{ hitId, hitName }` regardless of geometry kind.

## Testing

- vitest unit tests: seeded RNG + selection determinism, URL encode/decode
  round-trip and malformed input, scoring, tile-coordinate math,
  point-in-polygon (holes, multipolygons, antimeridian-adjacent tiles), hit
  resolution against a small recorded tile fixture.
- Manual browser check of the full loop before calling a milestone done, on
  desktop and on touch devices (see "Touch and small screens").
- Unit-test the input logic that decides tap vs. gesture vs. click-to-guess.

## Risks to check early

- **Selection read cost on the 760 MB parquet.** With 1 row per row group
  (~340 groups), reading attribute columns may mean many small range
  requests and a large footer. Measure; if slow, select from
  `adm0_points.parquet` (same ids/attributes) and say so in the panel.
- Clicks on 3D terrain: confirm the event `lngLat` is the terrain-surface
  location, not the ellipsoid, at high pitch.
- Tiles where a country is split across the antimeridian (Fiji, Russia).

## Calls made during review (author's, not the user's)

- A failed hit-test fetch is not a miss: show "Couldn't check that guess —
  try again", no penalty.
- MapLibre's own loads of the FieldMaps PMTiles (borders hint, highlights)
  are not listed in the panel; only reads the app makes itself.
- Skip reveal: briefly outline the skipped country without moving the camera.
- Verify `adm0_id` is unique per `State` row before relying on it; if not,
  fall back to `iso3`.

## Left to the builder

- Module layout, styling, exact UI copy, quiz titles/counts.
- RNG algorithm, seed length/encoding.
- Point-in-polygon implementation details.
- Node LTS version for `.nvmrc`.
- Hosting/deploy target (not yet discussed with the user).
