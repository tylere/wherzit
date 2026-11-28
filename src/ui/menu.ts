import { QUIZZES } from '../config/quizzes'

export interface Menu {
  showMenu(notice?: string): void
  showChallenge(title: string, onPlay: () => void): void
  showLoading(message?: string): void
  showFatal(message: string): void
  showError(message: string, onRetry: () => void): void
  hide(): void
}

function button(label: string, onClick: () => void, className = ''): HTMLButtonElement {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = label
  b.className = className
  b.addEventListener('click', onClick)
  return b
}

export function createMenu(parent: HTMLElement, onPick: (quizId: string) => void): Menu {
  const root = document.createElement('div')
  root.className = 'wz-overlay'
  parent.append(root)

  const card = (...children: (string | Node)[]) => {
    const c = document.createElement('div')
    c.className = 'wz-card'
    c.append(...children)
    root.replaceChildren(c)
    root.hidden = false
    return c
  }
  const heading = (text: string) => {
    const h = document.createElement('h1')
    h.textContent = text
    return h
  }
  const para = (text: string, className = '') => {
    const p = document.createElement('p')
    p.textContent = text
    p.className = className
    return p
  }

  const menu: Menu = {
    showMenu(notice) {
      const list = document.createElement('div')
      list.className = 'wz-quizzes'
      for (const q of QUIZZES) list.append(button(q.title, () => onPick(q.id)))
      card(heading('Wherzit?'), para(notice ?? 'Find places on the globe. Turn on borders and labels if you have to. Pick a quiz.'), list)
    },
    showChallenge(title, onPlay) {
      card(heading('Wherzit?'), para('A friend shared this quiz with you.'), button(`Play ${title}`, onPlay), button('Pick another', () => menu.showMenu(), 'secondary'))
    },
    showLoading(message = 'Loading…') {
      card(para(message, 'wz-loading'))
    },
    showFatal(message) {
      card(heading('Wherzit?'), para(message))
    },
    showError(message, onRetry) {
      card(
        heading('Something went wrong'),
        para(message),
        button('Retry', onRetry),
        button('Back to menu', () => menu.showMenu(), 'secondary'),
      )
    },
    hide() {
      root.hidden = true
    },
  }
  return menu
}
