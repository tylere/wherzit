import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Protocol } from 'pmtiles'
import type { Source } from '../config/sources'
import { buildStyle } from './style'

const ATTRIBUTIONS = [
  'U.S. Department of State, FieldMaps',
  'Esri, Maxar, Earthstar Geographics',
  'AWS Terrain Tiles (Mapzen/Nextzen), USGS, NASA',
  '© OpenStreetMap contributors (OpenFreeMap)',
]

const CSS = `
.wz-popover{display:none;position:absolute;top:0;right:100%;margin-right:8px;max-width:min(260px,calc(100vw - 32px));
box-sizing:border-box;background:#fff;color:#333;border-radius:4px;box-shadow:0 1px 4px rgba(0,0,0,.3);padding:10px 12px;font:12px/1.4 sans-serif}
.wz-popover.open{display:block}
.wz-popover p{margin:0 0 6px}.wz-popover p:last-child{margin:0}
.wz-btn{display:flex;align-items:center;justify-content:center;width:29px;height:29px;padding:0;border:0;background:transparent;cursor:pointer;font:bold 16px sans-serif}
`

let protocolRegistered = false

// A button that toggles an optional popover; closes on outside click.
function popoverControl(title: string, label: string, fill: (panel: HTMLElement) => void, onToggle?: () => void, extraClass = '') {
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
      const panel = document.createElement('div')
      panel.className = 'wz-popover'
      fill(panel)
      button.addEventListener('click', () => {
        onToggle?.()
        if (!onToggle) panel.classList.toggle('open')
      })
      document.addEventListener('click', (e) => {
        if (!container.contains(e.target as Node)) panel.classList.remove('open')
      })
      container.append(button, panel)
      return container
    },
    onRemove() {
      container.remove()
    },
  }
}

export async function createMap(container: HTMLElement, source: Source): Promise<maplibregl.Map> {
  if (!protocolRegistered) {
    maplibregl.addProtocol('pmtiles', new Protocol().tile)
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
    popoverControl('Toggle terrain', '▲', () => {}, () => {
      terrainOn = !terrainOn
      map.setTerrain(terrainOn ? { source: 'terrain-dem', exaggeration } : null)
    }, 'wz-terrain'),
  )
  map.addControl(
    popoverControl('Attribution', 'i', (panel) => {
      for (const a of ATTRIBUTIONS) {
        const p = document.createElement('p')
        p.textContent = a
        panel.append(p)
      }
    }),
  )

  await new Promise<void>((resolve) => map.once('load', () => resolve()))
  map.setTerrain({ source: 'terrain-dem', exaggeration })
  return map
}
