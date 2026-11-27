import type { IControl } from 'maplibre-gl'
import type { Hint } from '../game/session'

const BORDERS_ICON =
  '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 6l5-3 4 2 5-1-1 6 2 5-6 2-4-2-4 1z"/></svg>'

/** Borders / Labels toggle buttons for the map's control column. */
export function createHintControl(onHint: (hint: Hint, on: boolean) => void): IControl & { reset(): void } {
  const container = document.createElement('div')
  container.className = 'maplibregl-ctrl maplibregl-ctrl-group wz-hint-ctrl'
  const buttons = ([['b', 'Borders'], ['l', 'Labels']] as const).map(([hint, title]) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'wz-btn'
    const tip = `${title}: no time penalty (noted on your score)`
    button.title = tip
    button.setAttribute('aria-label', tip)
    button.setAttribute('aria-pressed', 'false')
    if (hint === 'b') button.innerHTML = BORDERS_ICON
    else button.textContent = 'Aa'
    button.addEventListener('click', () => {
      const on = button.getAttribute('aria-pressed') !== 'true'
      button.setAttribute('aria-pressed', String(on))
      onHint(hint, on)
    })
    container.append(button)
    return button
  })
  return {
    onAdd: () => container,
    onRemove: () => container.remove(),
    reset() {
      for (const b of buttons) b.setAttribute('aria-pressed', 'false')
    },
  }
}
