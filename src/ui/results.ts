import { getQuiz } from '../config/quizzes'
import { computeScore, formatSeconds, PENALTIES } from '../game/score'
import type { ResultState } from '../game/urlState'
import { showToast } from './toast'

export interface Results {
  show(result: ResultState): void
  hide(): void
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export function hintsLine(hints: string): string | null {
  if (hints === 'bl') return 'with borders and labels'
  if (hints === 'b') return 'with borders'
  if (hints === 'l') return 'with labels'
  return null
}

/** navigator.share, then clipboard, then a selected textarea. */
export async function shareLink(url: string, title: string): Promise<void> {
  if (navigator.share) {
    try {
      await navigator.share({ title, url })
      return
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    showToast('Link copied')
    return
  } catch {
    // fall through to the textarea fallback
  }
  const ta = document.createElement('textarea')
  ta.value = url
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  document.body.append(ta)
  ta.select()
  try {
    showToast(document.execCommand('copy') ? 'Link copied' : "Couldn't copy the link")
  } finally {
    ta.remove()
  }
}

export function createResults(
  parent: HTMLElement,
  handlers: { onPlay(quizId: string, seed: string): void; onMenu(): void; onShare(result: ResultState): void },
): Results {
  const root = document.createElement('div')
  root.className = 'wz-results'
  root.hidden = true
  parent.append(root)

  const el = (tag: string, text: string, className = '') => {
    const n = document.createElement(tag)
    n.textContent = text
    n.className = className
    return n
  }
  const button = (label: string, onClick: () => void, className = '') => {
    const b = el('button', label, className) as HTMLButtonElement
    b.type = 'button'
    b.addEventListener('click', onClick)
    return b
  }

  return {
    show(r) {
      const { miss: missPen, skip: skipPen, nudge: nudgePen } = PENALTIES[1]
      const rows = document.createElement('dl')
      const add = (k: string, v: string) => rows.append(el('dt', k), el('dd', v))
      add('Time', formatSeconds(r.t))
      add(`${plural(r.miss, 'miss', 'misses')} × ${missPen} s`, `+${formatSeconds(r.miss * missPen)}`)
      add(`${plural(r.skip, 'skip', 'skips')} × ${skipPen} s`, `+${formatSeconds(r.skip * skipPen)}`)
      if (r.nudge) add(`${plural(r.nudge, 'hint', 'hints')} × ${nudgePen} s`, `+${formatSeconds(r.nudge * nudgePen)}`)

      const hints = hintsLine(r.hints)
      root.replaceChildren(
        el('h2', getQuiz(r.quiz)?.title ?? r.quiz),
        el('div', formatSeconds(computeScore(r)), 'wz-score'),
        rows,
        ...(hints ? [el('p', hints, 'wz-hints-line')] : []),
        button('Play this quiz', () => handlers.onPlay(r.quiz, r.seed)),
        button('Share', () => handlers.onShare(r), 'secondary'),
        button('Menu', handlers.onMenu, 'secondary'),
      )
      root.hidden = false
    },
    hide() {
      root.hidden = true
    },
  }
}
