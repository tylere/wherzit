type Events = { on(e: 'sourcedata', h: () => void): unknown; off(e: 'sourcedata', h: () => void): unknown }
type ClassEl = { classList: { contains(c: string): boolean; remove(c: string): void } }

/**
 * MapLibre's compact attribution opens itself (maplibregl-compact-show) when it first gets content, and
 * only closes on the first drag. Start it closed: collapse once it has become compact.
 */
export function collapseAttribution(map: Events, el: ClassEl): void {
  const collapse = () => {
    if (!el.classList.contains('maplibregl-compact')) return false
    el.classList.remove('maplibregl-compact-show')
    return true
  }
  if (collapse()) return
  const onData = () => {
    if (collapse()) map.off('sourcedata', onData)
  }
  map.on('sourcedata', onData)
}
