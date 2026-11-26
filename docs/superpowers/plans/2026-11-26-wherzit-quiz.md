# wherzit Quiz Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static-site geography quiz on a 3D globe that reads its quiz data live from large remote GeoParquet/PMTiles files on Source Cooperative.

**Architecture:** Vite-built TypeScript (no framework) single page. Pure logic (seeded selection, scoring, URL state, tile math, point-in-polygon, game session, input classification) lives in small DOM-free modules with vitest tests. Thin adapters wrap MapLibre, hyparquet and pmtiles; every app-initiated range read is recorded in a fetch log shown in the "Under the hood" panel.

**Tech Stack:** TypeScript (strict), maplibre-gl 6.x, pmtiles 4.x, hyparquet 1.x + fzstd, @mapbox/vector-tile 3.x + pbf, vite, vitest, pnpm, Node LTS via `.nvmrc`.

**Spec:** `docs/superpowers/specs/2026-11-26-wherzit-quiz-design.md`

## Global Constraints

- Static output only; no server, no database, no quiz data copied into the repo (test fixtures excepted).
- Dependencies limited to: `maplibre-gl` 6.x, `pmtiles`, `hyparquet`, `fzstd`, `@mapbox/vector-tile`, `pbf`; dev: `vite`, `vitest`, `typescript`. Anything else → ask the user first. If a dependency ships no types, write a minimal `src/types/<pkg>.d.ts` instead of adding an `@types/*` package.
- TypeScript `strict: true`; `pnpm typecheck` (`tsc --noEmit`) must pass at the end of every task, alongside `pnpm test`.
- pnpm with committed `pnpm-lock.yaml`; Node pinned in `.nvmrc` (current LTS).
- Data base URL: `https://data.source.coop/fieldmaps/international/cc0/disaggregated/`
  - parquet: `adm0-polygons/adm0_polygons.parquet`; fallback `adm0-points/adm0_points.parquet`
  - tiles: `adm0-polygons/adm0_polygons.pmtiles`, layer `adm0_polygons`, maxzoom 12
- Id field `adm0_id`, name field `adm0_name`; filter columns `region1_nm`, `status_nm`. Parquet is ZSTD → pass `compressors: { ZSTD: ... }` backed by `fzstd`.
- Penalties (URL `v=1`): miss +10 s, skip +60 s. `minGuessZoom` default 6. Tile zoom = `min(floor(zoom), 12)`.
- URL hash forms: `#v=1&quiz=<id>&seed=<hex>` and `#v=1&quiz=<id>&seed=<hex>&t=<sec>&miss=<n>&skip=<n>&hints=<b|l|bl>`.
- Hints off by default; any hint ever on during a run is recorded.
- Must work on desktop, phones and tablets. Touch: tap drops pin, "Guess here" confirms. Mouse: click guesses.
- Basemap labels/borders never visible by default.
- Attribution: "U.S. Department of State, FieldMaps"; Esri, Maxar, Earthstar Geographics; AWS Terrain Tiles (Mapzen/Nextzen), USGS, NASA; © OpenStreetMap contributors (OpenFreeMap).
- Bugs: reproducing test first.

## Review Focus

1. Malformed, stale or hand-edited share URLs (missing params, unknown quiz id, `v=2`, negative/NaN `t`, non-hex seed) → start screen with a gentle message, never a crash. *(Task 3)*
2. Clicks on a wrapped world copy or exactly on ±180°/high latitudes → longitude wrapped and latitude clamped before tile lookup. *(Task 4)*
3. A tile absent from the archive (open ocean) → "open water" miss, not an error; a network failure → no penalty, "try again". *(Task 4)*
4. Rapid repeat taps/clicks while a hit test is in flight → exactly one guess counted. *(Task 7)*
5. A quiz filter matching fewer rows than `count` → play all matches, don't crash or pad. *(Task 2)*

---

## File Structure

```
.nvmrc  package.json  pnpm-lock.yaml  vite.config.ts  index.html
src/main.ts                 app bootstrap and wiring (Task 9)
src/styles.css              responsive layout (Tasks 9–10)
src/config/sources.ts       Source definitions (Task 5)
src/config/quizzes.ts       Quiz list (Task 2)
src/game/rng.ts             seeded RNG, shuffle, seed generation (Task 2)
src/game/select.ts          target selection (Task 2)
src/game/score.ts           penalties + score (Task 3)
src/game/urlState.ts        hash encode/decode (Task 3)
src/game/session.ts         pure game state machine (Task 6)
src/geo/tiles.ts            lng/lat → tile, zoom choice (Task 4)
src/geo/pip.ts              even-odd point-in-rings (Task 4)
src/geo/hitTest.ts          decode tile + find hit; checkGuess (Task 4)
src/data/fetchLog.ts        observable log of remote reads (Task 5)
src/data/rangeFetch.ts      logged Range fetch + Content-Range parse (Task 5)
src/data/parquetRows.ts     logged AsyncBuffer + loadRows (Task 5)
src/data/tileSource.ts      logged pmtiles Source (Task 5)
src/input/guessInput.ts     tap/click/pin reducer + busy gate (Task 7)
src/map/style.ts            MapLibre style builder (Task 8)
src/map/createMap.ts        map + globe + terrain + controls (Task 8)
src/map/overlays.ts         found/reveal highlights, guess markers, hint toggles (Task 8)
src/ui/menu.ts hud.ts toast.ts results.ts hoodPanel.ts   (Tasks 9–10)
scripts/record-fixtures.mjs  records real tiles for tests (Task 4)
tests/live/measure-selection.live.test.ts  measures selection read cost (Task 5)
tests/**                    mirrors src/
tests/fixtures/*.mvt        recorded tiles (Task 4)
```

---

### Task 1: Project scaffold

**Files:**
- Create: `.nvmrc`, `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.live.config.ts`, `index.html`, `src/main.ts`, `.gitignore`, `tests/smoke.test.ts`

**Interfaces:**
- Produces: `pnpm test` (vitest run), `pnpm dev`, `pnpm build` → `dist/`.

- [ ] **Step 1:** Write `.nvmrc` with the current Node LTS major; run `fnm install` if missing.
- [ ] **Step 2:** `pnpm init`; `pnpm add maplibre-gl@^6 pmtiles hyparquet fzstd @mapbox/vector-tile pbf`; `pnpm add -D vite vitest typescript`. Set `"type": "module"` and scripts `dev: vite`, `build: vite build`, `preview: vite preview`, `test: vitest run`, `typecheck: tsc --noEmit`, `test:live: vitest run --config vitest.live.config.ts`.
- [ ] **Step 3:** `vite.config.ts` with `base: './'` (host-agnostic static output) and vitest `environment: 'node'`, `exclude: ['tests/live/**', 'node_modules/**']`. `vitest.live.config.ts` includes only `tests/live/**` (network tests, never in default run). `tsconfig.json`: `strict`, `target`/`lib` ES2022 + DOM, `module: ESNext`, `moduleResolution: bundler`, `noEmit`, `types: ['vite/client']`, include `src`, `tests`, configs. `.gitignore`: `node_modules`, `dist`.
- [ ] **Step 4:** Minimal `index.html` (full-viewport `#map`, `viewport-fit=cover` meta) loading `/src/main.ts`; `main.ts` logs nothing yet.
- [ ] **Step 5:** `tests/smoke.test.ts`: `expect(1 + 1).toBe(2)`. Run `pnpm test` → 1 passed; `pnpm typecheck` → no errors; `pnpm build` → `dist/index.html` exists.
- [ ] **Step 6:** Commit `chore: scaffold vite + vitest project` (include the spec's dependency-list update).

---

### Task 2: Seeded RNG, quiz list, target selection

**Files:**
- Create: `src/game/rng.ts`, `src/game/select.ts`, `src/config/quizzes.ts`
- Test: `tests/game/rng.test.ts`, `tests/game/select.test.ts`

**Interfaces:** (TypeScript signatures; export the named types)
- Produces:
  - `newSeed(): string` — 8 lowercase hex chars from `crypto.getRandomValues`.
  - `isValidSeed(s: string): boolean` — `/^[0-9a-f]{1,8}$/`.
  - `makeRng(seed: string): () => number` — mulberry32 over `parseInt(seed, 16)`, returns [0,1).
  - `shuffle<T>(items: T[], rng): T[]` — Fisher–Yates on a copy.
  - `selectTargets(rows: object[], quiz: Quiz, seed: string, idField: string): object[]` — filter with `quiz.where`, sort by `row[idField]` (string compare), shuffle, take `quiz.count`.
  - `QUIZZES: Quiz[]`, `getQuiz(id): Quiz | undefined`, where `Quiz = { id, title, sourceId, where(row): boolean, count, minGuessZoom }`.
  - Quizzes: `africa-20`, `europe-20`, `asia-20`, `americas-20` (`region1_nm` equals `Africa`/`Europe`/`Asia`/`Americas`), `world-50` (any region); all require `status_nm === 'State'`; `sourceId: 'fieldmaps-adm0'`; `minGuessZoom: 6`.

- [ ] **Step 1: Write failing tests**

```js
// rng.test.ts
test('same seed → same sequence', () => {
  const a = makeRng('00c0ffee'), b = makeRng('00c0ffee')
  expect([a(), a(), a()]).toEqual([b(), b(), b()])
})
test('different seeds differ', () => { expect(makeRng('1')()).not.toBe(makeRng('2')()) })
test('sequence is frozen (share links depend on it)', () => {
  const r = makeRng('00c0ffee'); expect([r(), r(), r()]).toMatchInlineSnapshot()
})
test('newSeed is valid', () => { expect(isValidSeed(newSeed())).toBe(true) })
test('isValidSeed rejects junk', () => {
  for (const s of ['', 'xyz', '123456789', 'ABC']) expect(isValidSeed(s)).toBe(false)
})

// select.test.ts — rows: 30 fake rows {adm0_id:'X'+i, region1_nm, status_nm}
test('filters, then is deterministic for quiz+seed', ...)        // all picked rows satisfy where; two calls equal
test('independent of input row order', ...)                       // reversed rows → same result
test('fewer matches than count → all matches, no padding', ...)  // 3 matching rows, count 20 → length 3
test('frozen selection for a fixed seed', ...)                    // toMatchInlineSnapshot of ids
```

- [ ] **Step 2:** `pnpm test tests/game` → FAIL (modules missing).
- [ ] **Step 3:** Implement `rng.ts`, `select.ts`, `quizzes.ts` per Interfaces.
- [ ] **Step 4:** `pnpm test tests/game` → PASS (inline snapshots written on first run; inspect them, then rerun → PASS).
- [ ] **Step 5:** Commit `feat: seeded target selection and quiz list`.

---

### Task 3: Scoring and URL state

**Files:**
- Create: `src/game/score.ts`, `src/game/urlState.ts`
- Test: `tests/game/score.test.ts`, `tests/game/urlState.test.ts`

**Interfaces:**
- Consumes: `getQuiz`, `isValidSeed` (Task 2).
- Produces:
  - `PENALTIES = { 1: { miss: 10, skip: 60 } }`, `URL_VERSION = 1`.
  - `computeScore({ t, miss, skip }, v = 1): number` — `t + miss*P.miss + skip*P.skip`, rounded to 0.1.
  - `formatSeconds(s): string` — `m:ss.s` (e.g. `192.4` → `3:12.4`).
  - `encodeHash(state): string` where `state = { quiz, seed } | { quiz, seed, t, miss, skip, hints: string }`; key order `v,quiz,seed,t,miss,skip,hints`; omit `hints` when empty; `t` with one decimal.
  - `decodeHash(hash: string): { kind: 'none' } | { kind: 'challenge', quiz, seed } | { kind: 'result', quiz, seed, t, miss, skip, hints } | { kind: 'invalid', reason: string }`.

- [ ] **Step 1: Write failing tests**

```js
test('score', () => { expect(computeScore({ t: 192.4, miss: 3, skip: 1 })).toBe(282.4) })
test('formatSeconds', () => { expect(formatSeconds(192.4)).toBe('3:12.4') })
test('challenge round-trip', () => {
  const h = encodeHash({ quiz: 'africa-20', seed: '8f3a' })
  expect(h).toBe('#v=1&quiz=africa-20&seed=8f3a')
  expect(decodeHash(h)).toEqual({ kind: 'challenge', quiz: 'africa-20', seed: '8f3a' })
})
test('result round-trip', () => {
  const s = { quiz: 'africa-20', seed: '8f3a', t: 192.4, miss: 3, skip: 0, hints: 'b' }
  expect(encodeHash(s)).toBe('#v=1&quiz=africa-20&seed=8f3a&t=192.4&miss=3&skip=0&hints=b')
  expect(decodeHash(encodeHash(s))).toEqual({ kind: 'result', ...s })
})
test('empty hash → none', () => { expect(decodeHash('')).toEqual({ kind: 'none' }) })
test.each([
  '#quiz=africa-20&seed=8f3a',                    // no v
  '#v=2&quiz=africa-20&seed=8f3a',                // future version
  '#v=1&quiz=nope&seed=8f3a',                     // unknown quiz
  '#v=1&quiz=africa-20&seed=zz',                  // bad seed
  '#v=1&quiz=africa-20&seed=8f3a&t=-5&miss=0&skip=0',
  '#v=1&quiz=africa-20&seed=8f3a&t=NaN&miss=0&skip=0',
  '#v=1&quiz=africa-20&seed=8f3a&t=10&miss=1.5&skip=0',
  '#v=1&quiz=africa-20&seed=8f3a&t=10&miss=0&skip=0&hints=x',
  '#v=1&quiz=africa-20&seed=8f3a&t=10',           // partial result
])('invalid: %s', (h) => { expect(decodeHash(h).kind).toBe('invalid') })
```

- [ ] **Step 2:** `pnpm test tests/game/score.test.ts tests/game/urlState.test.ts` → FAIL.
- [ ] **Step 3:** Implement per Interfaces using `URLSearchParams`. `miss`/`skip` must be non-negative integers; `t` finite and ≥ 0.
- [ ] **Step 4:** Rerun → PASS.
- [ ] **Step 5:** Commit `feat: scoring and shareable URL state`.

---

### Task 4: Tile math, point-in-polygon, hit test

**Files:**
- Create: `src/geo/tiles.ts`, `src/geo/pip.ts`, `src/geo/hitTest.ts`, `scripts/record-fixtures.mjs`, `tests/fixtures/6-34-29.mvt`, `tests/fixtures/6-32-30.mvt`
- Test: `tests/geo/tiles.test.ts`, `tests/geo/pip.test.ts`, `tests/geo/hitTest.test.ts`

**Interfaces:**
- Produces:
  - `wrapLng(lng): number` → [-180, 180); `clampLat(lat)` → ±85.0511287798.
  - `tileZoomFor(mapZoom, maxZoom = 12): number` → `min(floor(mapZoom), maxZoom)`.
  - `lngLatToTile(lng, lat, z): { x, y, px, py }` — Web Mercator tile indices plus the point's position within the tile as fractions in [0,1) (`px`, `py`). Wraps/clamps first.
  - `pointInRings(pt: {x,y}, rings: {x,y}[][]): boolean` — even-odd ray casting over **all** rings of a feature (handles holes and multipolygons without ring classification).
  - `hitTestTile(bytes: ArrayBuffer|Uint8Array, layer: string, px, py, fields: { idField, nameField }): { hitId, hitName } | null` — `new VectorTile(new Pbf(bytes))`, layer missing → null; scale `px,py` by `layer.extent`; first polygon feature (type 3) whose `loadGeometry()` contains the point.
  - `checkGuess({ lng, lat, mapZoom, source, getTile }): Promise<{ status: 'hit', hitId, hitName } | { status: 'water' } | { status: 'error', error }>` — `getTile(z,x,y)` resolves to bytes or `undefined`; `undefined` or no containing feature → `water`; thrown/rejected → `error`. `source` supplies `tileLayer`, `tileMaxZoom`, `idField`, `nameField` (see Task 5).

- [ ] **Step 1:** Write `scripts/record-fixtures.mjs`: for each of `[6,34,29]` and `[6,32,30]`, `new PMTiles(url).getZxy(z,x,y)` and write `data` to `tests/fixtures/z-x-y.mvt`. Run `node scripts/record-fixtures.mjs`; both files exist and are non-empty.
- [ ] **Step 2: Write failing tests**

```js
// tiles.test.ts
test('origin at z1', () => { expect(lngLatToTile(0, 0, 1)).toMatchObject({ x: 1, y: 1 }) })
test('wraps world copies', () => { expect(lngLatToTile(190, 10, 3)).toEqual(lngLatToTile(-170, 10, 3)) })
test('lng 180 wraps to column 0', () => { expect(lngLatToTile(180, 0, 2).x).toBe(0) })   // 180 wraps to -180
test('clamps poles', () => { expect(lngLatToTile(0, 89.9, 4).y).toBe(0); expect(lngLatToTile(0, -89.9, 4).y).toBe(15) })
test('tileZoomFor', () => { expect(tileZoomFor(7.9)).toBe(7); expect(tileZoomFor(15.2)).toBe(12) })

// pip.test.ts
const sq = (a, b) => [{x:a,y:a},{x:b,y:a},{x:b,y:b},{x:a,y:b},{x:a,y:a}]
test('inside square', () => { expect(pointInRings({x:5,y:5}, [sq(0,10)])).toBe(true) })
test('in hole is outside', () => { expect(pointInRings({x:5,y:5}, [sq(0,10), sq(4,6)])).toBe(false) })
test('second part of multipolygon', () => { expect(pointInRings({x:25,y:25}, [sq(0,10), sq(20,30)])).toBe(true) })

// hitTest.test.ts — fixtures from Step 1
test('Niger interior', ...)   // tile 6/34/29, point lng 12.0 lat 16.0 → hitName matches /Niger/
test('Chad interior', ...)    // same tile, lng 16.5 lat 14.0 → /Chad/
test('ocean in coastal tile → null', ...)  // tile 6/32/30, lng 3.0 lat 5.8 → null
test('land in coastal tile', ...)          // tile 6/32/30, lng 4.0 lat 7.5 → /Nigeria/
test('checkGuess: missing tile → water', async () => {
  expect(await checkGuess({ lng: -30, lat: 0, mapZoom: 8, source, getTile: async () => undefined })).toEqual({ status: 'water' })
})
test('checkGuess: fetch failure → error, not water', async () => {
  const r = await checkGuess({ lng: 12, lat: 16, mapZoom: 8, source, getTile: async () => { throw new Error('net') } })
  expect(r.status).toBe('error')
})
test('checkGuess: zoom 15 requests z12 tile', ...)  // spy getTile, assert called with z=12
```

(Fixture points were chosen from geography, not measured. If a recorded tile shows otherwise, pick another interior point for that country in the same tile and note it in the test.)

- [ ] **Step 3:** `pnpm test tests/geo` → FAIL.
- [ ] **Step 4:** Implement per Interfaces.
- [ ] **Step 5:** `pnpm test tests/geo` → PASS.
- [ ] **Step 6:** Commit `feat: tile-based point-in-polygon hit test`.

---

### Task 5: Logged remote reads and target loading

**Files:**
- Create: `src/data/fetchLog.ts`, `src/data/rangeFetch.ts`, `src/data/parquetRows.ts`, `src/data/tileSource.ts`, `src/config/sources.ts`, `tests/live/measure-selection.live.test.ts`
- Test: `tests/data/rangeFetch.test.ts`, `tests/data/fetchLog.test.ts`, `tests/data/parquetRows.test.ts`

**Interfaces:**
- Produces:
  - `createFetchLog(): { add(entry), entries(): Entry[], subscribe(fn): () => void }`, `Entry = { purpose, file, offset, bytes, fileSize: number|null, ms }`.
  - `parseContentRange(h: string|null): { start, end, total: number|null } | null`.
  - `rangeFetch(url, offset, length, { log, purpose, fetchImpl = fetch }): Promise<ArrayBuffer>` — sends `Range: bytes=offset-(offset+length-1)`, logs one entry, throws on non-2xx.
  - `loadRows(url, columns, { log, purpose = 'select targets', fetchImpl }): Promise<object[]>` — builds an `AsyncBuffer` (`byteLength` from a logged `HEAD`, `slice` via `rangeFetch`) and calls `parquetReadObjects({ file, columns, compressors: { ZSTD: (input, outLen) => fzstd.decompress(input) } })`.
  - `createLoggedTileSource(url, { log }): pmtiles.Source` — `getKey() = url`; `getBytes(offset, length, signal)` → `{ data }` via `rangeFetch` with purpose `hit test`.
  - `SOURCES = { 'fieldmaps-adm0': { id, title, attribution, parquetUrl, pmtilesUrl, tileLayer: 'adm0_polygons', tileMaxZoom: 12, idField: 'adm0_id', nameField: 'adm0_name', columns: ['adm0_id','adm0_name','region1_nm','status_nm'], geometryKind: 'polygon' } }`.

- [ ] **Step 1: Write failing tests**

```js
test('parseContentRange', () => {
  expect(parseContentRange('bytes 0-1023/758936917')).toEqual({ start: 0, end: 1023, total: 758936917 })
  expect(parseContentRange('bytes 0-9/*')).toEqual({ start: 0, end: 9, total: null })
  expect(parseContentRange(null)).toBeNull()
})
test('rangeFetch sends Range and logs bytes + file size', async () => {
  // fake fetchImpl returns 206, 10 bytes, Content-Range 'bytes 100-109/5000'
  // expect header 'bytes=100-109'; log entry { file: 'x.parquet', offset: 100, bytes: 10, fileSize: 5000, purpose: 'p' }
})
test('rangeFetch throws on 500 and still logs nothing as success', ...)
test('fetchLog notifies subscribers and unsubscribes', ...)
test('loadRows reads ZSTD parquet columns', async () => {
  // fetchImpl serves tests/fixtures/... bytes from a local file: use the 23 KB adm0_points.parquet
  // downloaded once by scripts/record-fixtures.mjs into tests/fixtures/adm0_points.parquet
  // expect rows.length > 300 and rows[0] to have keys adm0_id, adm0_name, region1_nm, status_nm
})
```

Extend `scripts/record-fixtures.mjs` to also download `adm0-points/adm0_points.parquet` into `tests/fixtures/` (rerun it).

- [ ] **Step 2:** `pnpm test tests/data` → FAIL.
- [ ] **Step 3:** Implement per Interfaces. (The `file` in log entries is the URL's last path segment. Type the tile source as `import type { Source } from 'pmtiles'`.)
- [ ] **Step 4:** `pnpm test tests/data` → PASS.
- [ ] **Step 5: Measure the selection read cost.** `tests/live/measure-selection.live.test.ts` (run with `pnpm test:live`) calls `loadRows(SOURCES['fieldmaps-adm0'].parquetUrl, columns, { log })` against the live polygons file and prints request count, total bytes, wall time. Run it. **Decision rule:** if > 3 s or > 5 MB, set `parquetUrl` to the points file and add `selectionNote: 'Reading the 23 KB label-points file: same ids and attributes; the 760 MB polygon file needs N requests / X MB just for these columns.'` (fill in measured numbers). Otherwise keep the polygons file. Record the measured numbers in a comment in `sources.ts`.
- [ ] **Step 6:** Assert `adm0_id` is unique among `status_nm === 'State'` rows (an assertion in the same live test). If not unique, switch `idField` to `iso3` and add `iso3` to `columns`.
- [ ] **Step 7:** Commit `feat: logged range reads for parquet and pmtiles`.

---

### Task 6: Game session state machine

**Files:**
- Create: `src/game/session.ts`
- Test: `tests/game/session.test.ts`

**Interfaces:**
- Consumes: `computeScore` (Task 3).
- Produces (all pure; return new state):
  - `startSession({ quizId, seed, targets: {id,name}[], now, hints = '' }): Session` — `{ quizId, seed, targets, index: 0, misses: 0, skips: 0, hints: Set<'b'|'l'>, startedAt: now, finishedAt: null, guesses: [] }`.
  - `currentTarget(s): {id,name} | null`.
  - `applyGuess(s, { lng, lat, result, now }): { session, outcome }` with `result` from `checkGuess` (`hit` or `water` only; callers never pass `error`). `outcome = { kind: 'correct' | 'wrong' | 'water', targetName, hitName? }`. Correct → index+1; wrong/water → misses+1. Every guess appended to `guesses` as `{ lng, lat, correct }`. Last correct → `finishedAt = now`.
  - `skipTarget(s, now): { session, skipped: {id,name} }` — skips+1, index+1, may finish.
  - `setHint(s, hint, on): Session` — adding is sticky (turning off never removes from the record).
  - `elapsed(s, now): number` seconds.
  - `toResult(s): { quiz, seed, t, miss, skip, hints }` — `hints` is `'b'`, `'l'`, `'bl'` or `''`; only valid when finished.

- [ ] **Step 1: Write failing tests**

```js
const T = [{ id: 'NER', name: 'Niger' }, { id: 'TCD', name: 'Chad' }]
test('correct guess advances', ...)             // hit NER → outcome correct, index 1
test('wrong guess counts miss, names what was hit', ...) // hit TCD while target NER → kind wrong, hitName 'Chad', misses 1, index 0
test('water is a miss', ...)
test('skip adds skip and advances', ...)
test('finishing sets finishedAt and toResult', () => {
  // start at 0; wrong at 5000; correct at 10000; skip at 70000 → finished
  // toResult → { quiz, seed, t: 70, miss: 1, skip: 1, hints: '' }
})
test('hint use is sticky', ...)                 // setHint b on, off → toResult.hints 'b'
test('hints already on at start are recorded', ...) // startSession({ hints: 'l' }) → 'l'
test('guesses after finish are ignored', ...)  // applyGuess on finished session → same session, outcome null
```

- [ ] **Step 2:** `pnpm test tests/game/session.test.ts` → FAIL.
- [ ] **Step 3:** Implement per Interfaces.
- [ ] **Step 4:** Rerun → PASS.
- [ ] **Step 5:** Commit `feat: game session state machine`.

---

### Task 7: Guess input (mouse vs touch, busy gate)

**Files:**
- Create: `src/input/guessInput.ts`
- Test: `tests/input/guessInput.test.ts`

**Interfaces:**
- Produces (pure reducer):
  - `initialInput(): { pin: null | {lng,lat}, busy: false }`.
  - `onTap(state, { pointerType: 'mouse'|'touch'|'pen', lng, lat, zoom, minZoom, movedPx, pointers }): { state, action }` where `action` ∈ `{type:'ignore'}`, `{type:'zoom-in'}`, `{type:'pin', lng, lat}`, `{type:'guess', lng, lat}`.
    - `pointers > 1` or `movedPx > 6` → ignore. `busy` → ignore.
    - `zoom < minZoom` → zoom-in (pin cleared).
    - mouse → guess (sets busy). touch/pen → pin (replaces any pin).
  - `onConfirm(state): { state, action }` — with pin and not busy → guess at pin, clear pin, set busy; otherwise ignore.
  - `onCheckDone(state): state` — busy false.

- [ ] **Step 1: Write failing tests** — one per rule above, plus:

```js
test('second click while checking is ignored', () => {
  let { state, action } = onTap(initialInput(), mouse(8))
  expect(action.type).toBe('guess')
  ;({ action } = onTap(state, mouse(8)))
  expect(action.type).toBe('ignore')
  ;({ action } = onTap(onCheckDone(state), mouse(8)))
  expect(action.type).toBe('guess')
})
test('double confirm counts once', ...)
test('pinch end (pointers 2) never guesses', ...)
```

- [ ] **Step 2:** `pnpm test tests/input` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Rerun → PASS.
- [ ] **Step 5:** Commit `feat: guess input reducer for mouse and touch`.

---

### Task 8: Map, globe, hint layers, overlays

**Files:**
- Create: `src/map/style.ts`, `src/map/createMap.ts`, `src/map/overlays.ts`
- Test: `tests/map/style.test.ts`

**Interfaces:**
- Consumes: `SOURCES` (Task 5).
- Produces:
  - `buildStyle(source): StyleSpecification` — sources `satellite` (Esri World Imagery), `terrain-dem` (AWS Terrarium, `encoding: 'terrarium'`), `openmaptiles` (`https://tiles.openfreemap.org/planet`), `quiz` (`pmtiles://<pmtilesUrl>`, vector); glyphs `https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf`; `projection: { type: 'globe' }`; layers in order: `background`, `satellite`, `hint-borders` (line on `quiz`/`adm0_polygons`, `visibility: none`), `found` (line, filter `['in', ['get', idField], ['literal', []]]`), `reveal` (line, same empty filter), `guesses` (circle on a GeoJSON source `guesses`), `hint-labels` (symbol on `openmaptiles`/`place`, country + city classes, `text-font: ['Noto Sans Regular']`, `visibility: none`). No road or OSM boundary layers.
  - `createMap(container, source): Promise<maplibregl.Map>` — registers pmtiles `Protocol` via `maplibregl.addProtocol('pmtiles', protocol.tile)`, sets terrain (exaggeration 1.5 desktop, 1.0 when `matchMedia('(max-width: 600px)')`), adds NavigationControl, a terrain on/off control, and an attribution popover listing the Global Constraints attributions. Resolves on `load`.
  - `setHintLayer(map, 'b'|'l', on)`, `setFound(map, ids: string[])`, `flashReveal(map, id, ms = 2500)`, `setGuessMarkers(map, guesses)`, where correct and wrong guesses are coloured differently.

- [ ] **Step 1: Write failing tests** for `buildStyle`: hint layers start `visibility: 'none'`; no layer id matches `/road|boundary|highway/`; `projection.type === 'globe'`; `quiz` source URL begins `pmtiles://` and ends `adm0_polygons.pmtiles`.
- [ ] **Step 2:** `pnpm test tests/map` → FAIL. **Step 3:** Implement. **Step 4:** → PASS.
- [ ] **Step 5: Manual check** (`pnpm dev`, temporary call from `main.ts`): globe renders with imagery + terrain; toggling hints via console shows FieldMaps borders / labels; terrain toggle works. **At pitch ≥ 60° over mountains, log the `click` event `lngLat` and confirm it lands where the cursor touches the terrain.** If it doesn't, note the result in the commit message and use `map.unproject` with terrain handling instead.
- [ ] **Step 6:** Commit `feat: globe map with hint layers and overlays`.

---

### Task 9: Playable game: menu, HUD, toasts, wiring

**Files:**
- Create: `src/ui/menu.ts`, `src/ui/hud.ts`, `src/ui/toast.ts`, `src/styles.css`
- Modify: `src/main.ts`, `index.html`

**Interfaces:**
- Consumes everything above.
- Produces in `main.ts`: `startQuiz(quizId, seed)` — load rows (`loadRows`), `selectTargets`, `startSession`, write `encodeHash({quiz, seed})` with `history.replaceState`, start the timer when the first target is shown.

Copy (exact): HUD `Find: <NAME>` · `<i> / <n>` · timer `m:ss` with `(+Ns)` penalty total; toasts: wrong `That's <hitName>, not <targetName>. +10s`, water `That's open water. +10s`, zoom `Zoom in to guess`, error `Couldn't check that guess — try again`; touch confirm button `Guess here`; skip toast `That was <name>. +60s`.

- [ ] **Step 1:** Menu lists `QUIZZES` titles; choosing one calls `startQuiz(id, newSeed())`. Loading state shown while rows load; a load failure shows an error with Retry.
- [ ] **Step 2:** Wire pointer events on `map.getCanvasContainer()` (track `pointerType`, down position and active pointer count) with map `click` (for `lngLat`) → `onTap`; `pin` actions show a marker plus the `Guess here` button → `onConfirm`; `guess` actions → `checkGuess` with `getTile` from `new PMTiles(createLoggedTileSource(...)).getZxy` → `onCheckDone` → on `error` show the error toast (no penalty), else `applyGuess` → toast / `setFound` / `setGuessMarkers`.
- [ ] **Step 3:** Skip button → `skipTarget` + `flashReveal` (camera doesn't move) + skip toast. Hint toggles → `setHintLayer` (map) and `setHint` (session).
- [ ] **Step 4: Manual check (desktop):** play `africa-20` end to end; a wrong click names the clicked country; an ocean click says open water; below zoom 6 it says "Zoom in to guess"; a rapid double click counts once; with DevTools offline, a guess shows the error toast with no penalty.
- [ ] **Step 5:** Run `pnpm test` → all pass. Commit `feat: playable quiz loop`.

---

### Task 10: Results, share links, Under the hood, responsive pass

**Files:**
- Create: `src/ui/results.ts`, `src/ui/hoodPanel.ts`
- Modify: `src/main.ts`, `src/styles.css`

**Interfaces:**
- Consumes: `decodeHash`, `encodeHash`, `computeScore`, `formatSeconds`, `toResult`, fetch log.

- [ ] **Step 1: Startup routing** in `main.ts` from `decodeHash(location.hash)`: `none` → menu; `challenge` → "Play <title>" screen → `startQuiz(quiz, seed)`; `result` → results card for that result with `Play this quiz`; `invalid` → menu with `That link didn't work, so pick a quiz to play.`
- [ ] **Step 2: Results card** on finish: final score `formatSeconds(computeScore(...))`, breakdown (time, misses ×10 s, skips ×60 s), hints line (`with borders`, `with labels`, `with borders and labels`), guess markers left on the map, and a `Share` button that writes `encodeHash(toResult(s))` to the URL and uses `navigator.share` → clipboard fallback → `Link copied` toast (same pattern as geolibre-td's ShareControl).
- [ ] **Step 3: Under the hood panel** subscribed to the fetch log: one row per entry with purpose, file, `bytes` (human units), `of <fileSize>`, ms; a total line `N requests · X fetched of Y in files`. Show `source.selectionNote` when set.
- [ ] **Step 4: Responsive pass.** At ≤ 600 px wide, the HUD fits on one line with Skip as an icon. Hint toggles, terrain toggle and the panel live behind one menu button that opens a bottom sheet. Toasts sit above the `Guess here` button and never cover the pin. Apply `env(safe-area-inset-*)` padding.
- [ ] **Step 5: Manual check:** a finished game's link opened in a new tab shows the same result, and `Play this quiz` gives the same targets in the same order. A hand-edited link (`v=2`) shows the gentle message. Then the touch pass on iOS Safari (phone and iPad) and Android Chrome (or a device emulator if no device is available, and say so): panning or pinching never guesses, tap → pin → `Guess here` works, the layout has no overlaps, and terrain performance is acceptable (if not, lower the small-screen exaggeration or default terrain to off on small screens, and note it).
- [ ] **Step 6:** `pnpm test` → all pass; `pnpm build` succeeds; `pnpm preview` serves a working game from `dist/`. Commit `feat: results, share links, under-the-hood panel, mobile layout`.
