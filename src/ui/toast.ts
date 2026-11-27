let el: HTMLElement | undefined
let timer: ReturnType<typeof setTimeout> | undefined

/** Mid-screen message; fades out over the last `fadeMs`. */
export function showToast(message: string, { ms = 3000, fadeMs = 200 } = {}): void {
  if (!el) {
    el = document.createElement('div')
    el.className = 'wz-toast'
    el.setAttribute('role', 'status')
    el.setAttribute('aria-live', 'polite')
    document.body.append(el)
  }
  el.textContent = message
  el.style.transitionDuration = `${fadeMs}ms`
  el.classList.add('show')
  clearTimeout(timer)
  timer = setTimeout(() => el?.classList.remove('show'), ms - fadeMs)
}
