let el: HTMLElement | undefined
let timer: ReturnType<typeof setTimeout> | undefined

/** `center`: mid-screen, for wrong-guess feedback; fades out over the last `fadeMs`. */
export function showToast(message: string, { ms = 3000, center = false, fadeMs = 200 } = {}): void {
  if (!el) {
    el = document.createElement('div')
    el.className = 'wz-toast'
    el.setAttribute('role', 'status')
    el.setAttribute('aria-live', 'polite')
    document.body.append(el)
  }
  el.textContent = message
  el.classList.toggle('wz-toast-center', center)
  el.style.transitionDuration = `${fadeMs}ms`
  el.classList.add('show')
  clearTimeout(timer)
  timer = setTimeout(() => el?.classList.remove('show'), ms - fadeMs)
}
