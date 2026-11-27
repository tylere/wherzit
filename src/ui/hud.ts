export interface HudModel {
  /** null once the session is finished */
  targetName: string | null
  index: number
  total: number
  seconds: number
  penalty: number
  skipDisabled: boolean
  nudgeDisabled: boolean
  showGuess: boolean
  /** a guess is being checked over the network */
  checking: boolean
}

export interface Hud {
  render(m: HudModel): void
  show(visible: boolean): void
  /** The small-screen menu button (hidden by CSS on wide screens). */
  menuButton: HTMLButtonElement
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export function createHud(
  parent: HTMLElement,
  handlers: { onSkip(): void; onNudge(): void; onGuessHere(): void },
): Hud {
  const root = document.createElement('div')
  root.className = 'wz-hud'
  root.hidden = true

  const target = document.createElement('div')
  target.className = 'wz-target'
  const findLabel = document.createElement('div')
  findLabel.className = 'wz-find'
  findLabel.textContent = 'Find'
  const targetName = document.createElement('div')
  targetName.className = 'wz-target-name'
  target.append(findLabel, targetName)
  // Timing lives in its own bottom-center box.
  const stats = document.createElement('div')
  stats.className = 'wz-stats'
  stats.hidden = true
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
  skip.className = 'wz-skip'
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

  const nudge = document.createElement('button')
  nudge.type = 'button'
  nudge.className = 'wz-skip wz-nudge'
  nudge.textContent = 'Hint'
  nudge.title = 'Pan toward the country (+5 s)'
  nudge.addEventListener('click', handlers.onNudge)

  const row = document.createElement('div')
  row.className = 'wz-row'
  row.append(skip, nudge)
  const menuButton = document.createElement('button')
  menuButton.type = 'button'
  menuButton.className = 'wz-menu-btn'
  menuButton.setAttribute('aria-label', 'Menu')
  menuButton.textContent = '☰'
  root.append(target, row, menuButton)

  const guess = document.createElement('button')
  guess.type = 'button'
  guess.className = 'wz-guess'
  guess.textContent = 'Guess here'
  guess.hidden = true
  guess.addEventListener('click', handlers.onGuessHere)

  parent.append(root, stats, guess)

  return {
    menuButton,
    render(m) {
      findLabel.hidden = m.targetName === null
      targetName.textContent = m.targetName ?? 'Finished'
      progress.textContent = `${Math.min(m.index + 1, m.total)} / ${m.total}`
      time.textContent = mmss(m.seconds)
      penalty.textContent = m.penalty > 0 ? `(+${m.penalty}s)` : ''
      skip.disabled = m.skipDisabled
      nudge.disabled = m.nudgeDisabled
      stats.hidden = root.hidden || m.targetName === null // the results card shows the final time
      guess.hidden = !m.showGuess
      checking.textContent = m.checking ? 'Checking…' : ''
      document.body.classList.toggle('wz-is-checking', m.checking)
    },
    show(visible) {
      root.hidden = !visible
      if (!visible) {
        guess.hidden = true
        stats.hidden = true
      }
    },
  }
}
