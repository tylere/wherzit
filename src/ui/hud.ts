import type { Hint } from '../game/session'

export interface HudModel {
  /** null once the session is finished */
  targetName: string | null
  index: number
  total: number
  seconds: number
  penalty: number
  skipDisabled: boolean
  showGuess: boolean
  /** a guess is being checked over the network */
  checking: boolean
}

export interface Hud {
  render(m: HudModel): void
  /** Clear hint toggles back to off (new run). */
  reset(): void
  show(visible: boolean): void
  /** The Borders/Labels toggles, so the layout can relocate them (small screens). */
  hintsEl: HTMLElement
  /** The small-screen menu button (hidden by CSS on wide screens). */
  menuButton: HTMLButtonElement
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export function createHud(
  parent: HTMLElement,
  handlers: { onSkip(): void; onGuessHere(): void; onHint(hint: Hint, on: boolean): void },
): Hud {
  const root = document.createElement('div')
  root.className = 'wz-hud'
  root.hidden = true

  const target = document.createElement('div')
  target.className = 'wz-target'
  const stats = document.createElement('div')
  stats.className = 'wz-stats'
  const progress = document.createElement('span')
  const time = document.createElement('span')
  const penalty = document.createElement('span')
  penalty.className = 'wz-penalty'
  const checking = document.createElement('span')
  checking.className = 'wz-checking'
  checking.setAttribute('role', 'status')
  stats.append(progress, time, penalty, checking)

  const skip = document.createElement('button')
  skip.type = 'button'
  skip.setAttribute('aria-label', 'Skip')
  const skipText = document.createElement('span')
  skipText.className = 'wz-skip-text'
  skipText.textContent = 'Skip'
  const skipIcon = document.createElement('span')
  skipIcon.className = 'wz-skip-icon'
  skipIcon.setAttribute('aria-hidden', 'true')
  skipIcon.textContent = '⏭'
  skip.append(skipText, skipIcon)
  skip.addEventListener('click', handlers.onSkip)

  const hints = document.createElement('div')
  hints.className = 'wz-hints'
  const boxes: HTMLInputElement[] = []
  for (const [hint, label] of [['b', 'Borders'], ['l', 'Labels']] as const) {
    const l = document.createElement('label')
    const box = document.createElement('input')
    box.type = 'checkbox'
    box.addEventListener('change', () => handlers.onHint(hint, box.checked))
    boxes.push(box)
    l.append(box, ` ${label}`)
    hints.append(l)
  }

  const row = document.createElement('div')
  row.className = 'wz-row'
  row.append(skip, hints)
  const menuButton = document.createElement('button')
  menuButton.type = 'button'
  menuButton.className = 'wz-menu-btn'
  menuButton.setAttribute('aria-label', 'Menu')
  menuButton.textContent = '☰'
  root.append(target, stats, row, menuButton)

  const guess = document.createElement('button')
  guess.type = 'button'
  guess.className = 'wz-guess'
  guess.textContent = 'Guess here'
  guess.hidden = true
  guess.addEventListener('click', handlers.onGuessHere)

  parent.append(root, guess)

  return {
    hintsEl: hints,
    menuButton,
    render(m) {
      target.textContent = m.targetName === null ? 'Finished' : `Find: ${m.targetName}`
      progress.textContent = `${Math.min(m.index + 1, m.total)} / ${m.total}`
      time.textContent = mmss(m.seconds)
      penalty.textContent = m.penalty > 0 ? `(+${m.penalty}s)` : ''
      skip.disabled = m.skipDisabled
      guess.hidden = !m.showGuess
      checking.textContent = m.checking ? 'Checking…' : ''
      document.body.classList.toggle('wz-is-checking', m.checking)
    },
    reset() {
      for (const b of boxes) b.checked = false
    },
    show(visible) {
      root.hidden = !visible
      if (!visible) guess.hidden = true
    },
  }
}
