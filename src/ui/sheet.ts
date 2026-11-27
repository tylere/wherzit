const SMALL = '(max-width: 900px)'

/**
 * Small screens: the terrain toggle and the Under-the-hood and About panels live in a
 * bottom sheet opened by the HUD's menu button. Wide screens: they sit where they started.
 */
export function createSheet(
  parent: HTMLElement,
  items: { menuButton: HTMLElement; panels: HTMLElement[] },
): void {
  parent.append(...items.panels) // wide-screen home

  const sheet = document.createElement('div')
  sheet.className = 'wz-sheet'
  sheet.hidden = true
  const body = document.createElement('div')
  body.className = 'wz-sheet-body'
  const terrain = document.createElement('button')
  terrain.type = 'button'
  terrain.className = 'wz-sheet-terrain'
  terrain.textContent = 'Toggle terrain'
  terrain.addEventListener('click', () => document.querySelector<HTMLButtonElement>('.wz-terrain button')?.click())
  const close = document.createElement('button')
  close.type = 'button'
  close.className = 'wz-sheet-close'
  close.textContent = 'Close'
  close.addEventListener('click', () => (sheet.hidden = true))
  body.append(terrain, close)
  sheet.append(body)
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) sheet.hidden = true
  })
  parent.append(sheet)

  items.menuButton.addEventListener('click', () => (sheet.hidden = !sheet.hidden))

  const mq = window.matchMedia(SMALL)
  const place = () => {
    if (mq.matches) {
      for (const p of items.panels) body.insertBefore(p, close)
    } else {
      parent.append(...items.panels)
      sheet.hidden = true
    }
  }
  mq.addEventListener('change', place)
  place()
}
