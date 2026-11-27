import * as maplibregl from 'maplibre-gl'
import { PMTiles } from 'pmtiles'
import './styles.css'
import { getQuiz } from './config/quizzes'
import { SOURCES } from './config/sources'
import { createFetchLog } from './data/fetchLog'
import { loadRows } from './data/parquetRows'
import { createLoggedTileSource } from './data/tileSource'
import { newSeed } from './game/rng'
import { PENALTIES } from './game/score'
import { selectTargets } from './game/select'
import {
  applyGuess,
  currentTarget,
  elapsed,
  setHint,
  skipTarget,
  startSession,
  toResult,
  useNudge,
  type Session,
} from './game/session'
import { decodeHash, encodeHash } from './game/urlState'
import { checkGuess } from './geo/hitTest'
import { renderedHit } from './geo/renderedHit'
import { createGestureTracker } from './input/gesture'
import { initialInput, onCheckDone, onConfirm, onTap, type InputAction, type InputState } from './input/guessInput'
import { createMap } from './map/createMap'
import { createHintControl } from './map/hintControl'
import { flashFound, flashReveal, flashWrong, setFound, setWrong, setGuessMarkers, setHintLayer } from './map/overlays'
import { nudgeCenter, nudgeFraction } from './map/nudge'
import { pointFromGeometry, showSkipped, type LngLat } from './map/skipView'
import { createHud } from './ui/hud'
import { createAboutPanel } from './ui/aboutPanel'
import { createHoodPanel } from './ui/hoodPanel'
import { createMenu } from './ui/menu'
import { createResults, shareLink } from './ui/results'
import { createSheet } from './ui/sheet'
import { hideToast, showToast } from './ui/toast'

const source = SOURCES['fieldmaps-adm0']!
const log = createFetchLog()
// One logged reader shared by the map (rendering) and the guess fallback, so both appear in the panel.
const pm = new PMTiles(createLoggedTileSource(source.pmtilesUrl, { log, purpose: 'quiz tiles' }))
const getTile = (z: number, x: number, y: number) => pm.getZxy(z, x, y).then((r) => r?.data)

// Assigned once the map is ready; every use is behind the menu, which stays on a loading card until then.
let map!: maplibregl.Map
const ui = document.getElementById('ui')!

let session: Session | null = null
let input: InputState = initialInput()
let found: string[] = []
let wrong: string[] = []
let labelPoints = new Map<string, LngLat | null>()
let checking = false
let pinMarker: maplibregl.Marker | null = null
let timer: ReturnType<typeof setInterval> | undefined

// Wrong-guess feedback: 10 s, fading over the last second (matches flashWrong).
const WRONG_TOAST = { ms: 10_000, fadeMs: 1_000 }

const ZOOM_IN = 'Zoom in to guess'

const quiz = () => getQuiz(session!.quizId)!

const hud = createHud(ui, {
  onSkip: () => skip(),
  onNudge: () => nudge(),
  onGuessHere: () => handleAction(applyInput(onConfirm(input))),
})

const hintControl = createHintControl((hint, on) => {
  setHintLayer(map, hint, on)
  if (session && session.finishedAt === null) session = setHint(session, hint, on)
})

const menu = createMenu(ui, (quizId) => void startQuiz(quizId, newSeed()))

const clearHash = () => history.replaceState(null, '', location.pathname + location.search)

const results = createResults(ui, {
  onPlay: (quizId, seed) => void startQuiz(quizId, seed),
  onMenu() {
    results.hide()
    clearHash()
    menu.showMenu()
  },
  onShare(r) {
    history.replaceState(null, '', encodeHash(r))
    void shareLink(location.href, `wherzit: ${getQuiz(r.quiz)?.title ?? r.quiz}`)
  },
})

createSheet(ui, {
  menuButton: hud.menuButton,
  panels: [createHoodPanel(log, source.selectionNote), createAboutPanel(source)],
})

function renderHud(): void {
  if (!session) return
  const s = session
  const finished = s.finishedAt !== null
  const penalty = s.misses * PENALTIES[1].miss + s.skips * PENALTIES[1].skip + s.nudges * PENALTIES[1].hint
  hud.render({
    targetName: finished ? null : (currentTarget(s)?.name ?? null),
    index: s.index,
    total: s.targets.length,
    seconds: elapsed(s, Date.now()),
    penalty,
    skipDisabled: finished || input.busy,
    nudgeDisabled: finished || !labelPoints.get(currentTarget(s)?.id ?? ''),
    showGuess: !finished && input.pin !== null && map.getZoom() >= quiz().minGuessZoom,
    checking,
  })
}

function syncPin(): void {
  if (!input.pin) {
    pinMarker?.remove()
    pinMarker = null
    return
  }
  pinMarker ??= new maplibregl.Marker()
  pinMarker.setLngLat([input.pin.lng, input.pin.lat]).addTo(map)
}

function applyInput(r: { state: InputState; action: InputAction }): InputAction {
  input = r.state
  syncPin()
  renderHud()
  return r.action
}

function handleAction(action: InputAction): void {
  if (action.type === 'zoom-in') showToast(ZOOM_IN)
  else if (action.type === 'guess') void runGuess(action.lng, action.lat)
}

/** Resolve from tiles the map has already rendered; null if the point is off-screen or tiles are loading. */
function renderedGuess(lng: number, lat: number) {
  const p = map.project([lng, lat])
  const c = map.getCanvas()
  if (p.x < 0 || p.y < 0 || p.x > c.clientWidth || p.y > c.clientHeight) return null
  return renderedHit(map.queryRenderedFeatures(p, { layers: ['hit-area'] }), source, map.isSourceLoaded('quiz'))
}

async function runGuess(lng: number, lat: number): Promise<void> {
  try {
    let result = renderedGuess(lng, lat) ?? null
    if (!result) {
      checking = true
      renderHud()
      const fetched = await checkGuess({ lng, lat, mapZoom: map.getZoom(), source, getTile })
      if (fetched.status === 'error') {
        showToast("Couldn't check that guess — try again")
        return
      }
      result = fetched
    }
    if (!session) return
    const target = currentTarget(session)
    const applied = applyGuess(session, { lng, lat, result, now: Date.now() })
    session = applied.session
    const { outcome } = applied
    if (!outcome) return
    if (outcome.kind === 'correct') {
      found = [...found, target!.id]
      flashFound(map, target!.id)
      showToast(`Correct — ${target!.name}!`)
    } else if (outcome.kind === 'wrong') {
      if (result.status === 'hit') {
        if (!wrong.includes(result.hitId)) wrong = [...wrong, result.hitId]
        setWrong(map, wrong)
        flashWrong(map, result.hitId)
      }
      showToast(`That's ${outcome.hitName}, not ${outcome.targetName}. +${PENALTIES[1].miss}s`, WRONG_TOAST)
    } else showToast(`That's open water. +${PENALTIES[1].miss}s`, WRONG_TOAST)
    setFound(map, found)
    setGuessMarkers(map, session.guesses)
    if (session.finishedAt !== null) onFinish(session)
  } finally {
    checking = false
    input = onCheckDone(input)
    renderHud()
  }
}

function skip(): void {
  if (!session || session.finishedAt !== null || input.busy) return
  const { session: next, skipped } = skipTarget(session, Date.now())
  session = next
  flashReveal(map, skipped.id)
  showSkipped(map, { id: skipped.id, point: labelPoints.get(skipped.id) ?? null, tileLayer: source.tileLayer, idField: source.idField })
  showToast(`That was ${skipped.name}. +${PENALTIES[1].skip}s`)
  input = { ...input, pin: null }
  syncPin()
  if (session.finishedAt !== null) onFinish(session)
  renderHud()
}

/** Hint button: pan a random 5-10% of the way toward the current target's label point (costs PENALTIES hint seconds). */
function nudge(): void {
  if (!session || session.finishedAt !== null) return
  const point = labelPoints.get(currentTarget(session)?.id ?? '')
  if (!point) return
  session = useNudge(session)
  const c = map.getCenter()
  map.easeTo({ center: nudgeCenter([c.lng, c.lat], point, nudgeFraction()), duration: 1000 })
  renderHud()
}

function onFinish(s: Session): void {
  clearInterval(timer)
  renderHud()
  results.show(toResult(s))
}

async function startQuiz(quizId: string, seed: string): Promise<void> {
  const q = getQuiz(quizId)!
  results.hide()
  menu.showLoading()
  const retry = () => void startQuiz(quizId, seed)
  let rows: Record<string, unknown>[]
  try {
    rows = (await loadRows(source.parquetUrl, source.columns, { log })) as Record<string, unknown>[]
  } catch (err) {
    console.error(err)
    menu.showError("Couldn't load the quiz data.", retry)
    return
  }
  const selected = selectTargets(rows, q, seed, source.idField)
  const targets = selected.map((row) => ({ id: String(row[source.idField]), name: String(row[source.nameField]) }))
  labelPoints = new Map(selected.map((row) => [String(row[source.idField]), pointFromGeometry(row[source.pointField])]))
  if (targets.length === 0) {
    menu.showError('No places matched this quiz', retry)
    return
  }

  clearInterval(timer)
  found = []
  wrong = []
  input = initialInput()
  syncPin()
  setFound(map, [])
  setWrong(map, [])
  flashWrong(map, null)
  flashFound(map, null)
  setGuessMarkers(map, [])
  hintControl.reset()
  setHintLayer(map, 'b', false)
  setHintLayer(map, 'l', false)
  history.replaceState(null, '', encodeHash({ quiz: quizId, seed }))
  session = startSession({ quizId, seed, targets, now: Date.now() })
  menu.hide()
  hud.show(true)
  renderHud()
  timer = setInterval(renderHud, 100)
}

// Gesture tracking: map `click` supplies lngLat (terrain-aware); pointer events supply the rest.
// pointerup/cancel are on window: a drag released over the HUD or a panel never reaches the canvas.
const tracker = createGestureTracker()
function wireMap(): void {
  const canvas = map.getCanvasContainer()
  const pointerType = (e: PointerEvent) => (e.pointerType === 'touch' || e.pointerType === 'pen' ? e.pointerType : 'mouse')
  canvas.addEventListener('pointerdown', (e) => tracker.down(e.pointerId, pointerType(e), e.clientX, e.clientY))
  canvas.addEventListener('pointermove', (e) => tracker.move(e.pointerId, e.clientX, e.clientY))
  window.addEventListener('pointerup', (e) => tracker.up(e.pointerId, e.clientX, e.clientY))
  window.addEventListener('pointercancel', (e) => tracker.up(e.pointerId, e.clientX, e.clientY))

  map.on('click', (e) => {
    if (!session || session.finishedAt !== null) return
    const snap = tracker.snapshot()
    handleAction(
      applyInput(
        onTap(input, {
          pointerType: snap.pointerType,
          lng: e.lngLat.lng,
          lat: e.lngLat.lat,
          zoom: map.getZoom(),
          minZoom: quiz().minGuessZoom,
          movedPx: snap.movedPx,
          pointers: snap.pointers,
          clickCount: e.originalEvent instanceof MouseEvent ? e.originalEvent.detail : undefined,
        }),
      ),
    )
  })

  // Zooming out below the guess threshold drops the pin and hides "Guess here";
  // zooming in past it dismisses "Zoom in to guess".
  map.on('zoom', () => {
    if (!session) return
    if (map.getZoom() >= quiz().minGuessZoom) hideToast(ZOOM_IN)
    if (input.pin && map.getZoom() < quiz().minGuessZoom) {
      input = { ...input, pin: null }
      syncPin()
    }
    renderHud()
  })
}

/** Drop any game in progress (a new share link replaced it). */
function abandonSession(): void {
  clearInterval(timer)
  session = null
  found = []
  wrong = []
  input = initialInput()
  syncPin()
  setFound(map, [])
  setWrong(map, [])
  flashWrong(map, null)
  flashFound(map, null)
  setGuessMarkers(map, [])
  hud.show(false)
  results.hide()
}

// Startup routing from the URL hash.
function routeFromHash(): void {
  const route = decodeHash(location.hash)
  if (route.kind === 'challenge') {
    menu.showChallenge(getQuiz(route.quiz)!.title, () => void startQuiz(route.quiz, route.seed))
  } else if (route.kind === 'result') {
    menu.hide()
    results.show(route)
  } else if (route.kind === 'invalid') {
    clearHash()
    menu.showMenu("That link didn't work, so pick a quiz to play.")
  } else {
    menu.showMenu()
  }
}

const MAP_TIMEOUT_MS = 20_000

async function boot(): Promise<void> {
  menu.showLoading('Loading map…')
  try {
    map = await Promise.race([
      createMap(document.getElementById('map')!, source, pm, [hintControl]),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('map load timed out')), MAP_TIMEOUT_MS)),
    ])
  } catch (err) {
    console.error(err)
    menu.showFatal("The map couldn't start. Your browser may not support WebGL.")
    return
  }
  wireMap()
  routeFromHash()
  // Pasting a second share link into an open tab only changes the hash. Our own history.replaceState
  // calls never fire hashchange.
  window.addEventListener('hashchange', () => {
    if (decodeHash(location.hash).kind === 'none') return
    abandonSession()
    routeFromHash()
  })
}

void boot()
