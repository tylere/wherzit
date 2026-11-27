let el: HTMLElement | undefined
let timer: ReturnType<typeof setTimeout> | undefined

export function showToast(message: string, ms = 3000): void {
  if (!el) {
    el = document.createElement('div')
    el.className = 'wz-toast'
    el.setAttribute('role', 'status')
    el.setAttribute('aria-live', 'polite')
    document.body.append(el)
  }
  el.textContent = message
  el.classList.add('show')
  clearTimeout(timer)
  timer = setTimeout(() => el?.classList.remove('show'), ms)
}
