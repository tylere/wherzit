import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { PMTiles, Protocol } from 'pmtiles'
import type { Source } from '../config/sources'
import { collapseAttribution } from './attribution'
import { buildStyle } from './style'
import { configureMaplibreWorker } from './worker'

const CSS = `
.wz-btn{display:flex;align-items:center;justify-content:center;width:29px;height:29px;padding:0;border:0;background:transparent;cursor:pointer;font:bold 16px sans-serif}
.wz-hint-ctrl button[aria-pressed="true"],.wz-hint-ctrl button[aria-pressed="true"]:hover{background-color:#1b6ef3 !important;color:#fff}
`

let protocolRegistered = false

// A single-button control (terrain toggle).
function buttonControl(title: string, label: string, onClick: () => void, extraClass = '') {
  let container: HTMLElement
  return {
    onAdd() {
      container = document.createElement('div')
      container.className = `maplibregl-ctrl maplibregl-ctrl-group ${extraClass}`.trim()
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'wz-btn'
      button.title = title
      button.setAttribute('aria-label', title)
      button.textContent = label
      button.addEventListener('click', onClick)
      container.append(button)
      return container
    },
    onRemove() {
      container.remove()
    },
  }
}

/**
 * `quizTiles`: the app's logged PMTiles reader, shared with MapLibre so its quiz-tile reads are logged too.
 * `extraControls`: added under the terrain toggle (above attribution).
 */
export async function createMap(
  container: HTMLElement,
  source: Source,
  quizTiles?: PMTiles,
  extraControls: maplibregl.IControl[] = [],
): Promise<maplibregl.Map> {
  if (!protocolRegistered) {
    configureMaplibreWorker()
    const protocol = new Protocol()
    if (quizTiles) protocol.add(quizTiles)
    maplibregl.addProtocol('pmtiles', protocol.tile)
    protocolRegistered = true
  }
  const style = document.createElement('style')
  style.textContent = CSS
  document.head.append(style)

  const exaggeration = window.matchMedia('(max-width: 600px)').matches ? 1.0 : 1.5
  const map = new maplibregl.Map({
    container,
    style: buildStyle(source),
    center: [0, 20],
    zoom: 1.5,
    maxPitch: 85,
    doubleClickZoom: false,
    attributionControl: false,
  })
  map.addControl(new maplibregl.NavigationControl())

  let terrainOn = true
  map.addControl(
    buttonControl('Toggle terrain', '▲', () => {
      terrainOn = !terrainOn
      map.setTerrain(terrainOn ? { source: 'terrain-dem', exaggeration } : null)
    }, 'wz-terrain'),
  )
  for (const c of extraControls) map.addControl(c)
  // Compact attribution (built from each source's `attribution`), in the top-right control column so it
  // never collides with the bottom-right results card, Guess-here button or toasts.
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'top-right')
  const attrib = map.getContainer().querySelector('.maplibregl-ctrl-attrib')
  if (attrib) collapseAttribution(map, attrib)

  await new Promise<void>((resolve) => map.once('load', () => resolve()))
  map.setTerrain({ source: 'terrain-dem', exaggeration })
  return map
}
