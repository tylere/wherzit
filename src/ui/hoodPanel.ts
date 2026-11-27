import type { Entry, FetchLog } from '../data/fetchLog'
import { formatBytes, summarize } from './hoodFormat'

const MAX_ROWS = 200

export function createHoodPanel(log: FetchLog, selectionNote?: string): HTMLElement {
  const root = document.createElement('details')
  root.className = 'wz-hood'
  const summary = document.createElement('summary')
  summary.textContent = 'Under the hood'
  root.append(summary)

  if (selectionNote) {
    const note = document.createElement('p')
    note.className = 'wz-hood-note'
    note.textContent = selectionNote
    root.append(note)
  }

  const totals = document.createElement('p')
  totals.className = 'wz-hood-totals'
  const list = document.createElement('ol')
  list.className = 'wz-hood-rows'
  root.append(totals, list)

  const addRow = (e: Entry) => {
    const li = document.createElement('li')
    const size = e.fileSize === null ? '' : ` of ${formatBytes(e.fileSize)}`
    li.textContent = `${e.purpose} · ${e.file.split('/').pop()} · ${formatBytes(e.bytes)}${size} · ${Math.round(e.ms)} ms`
    list.append(li)
    while (list.childElementCount > MAX_ROWS) list.firstElementChild?.remove()
  }

  const renderTotals = () => {
    const s = summarize(log.entries())
    const n = s.requests
    totals.textContent = `${n} ${n === 1 ? 'request' : 'requests'} · ${formatBytes(s.fetched)} fetched of ${formatBytes(s.filesTotal)} in files`
  }
  let pending = false
  const scheduleTotals = () => {
    if (pending) return
    pending = true
    requestAnimationFrame(() => {
      pending = false
      renderTotals()
    })
  }

  for (const e of log.entries()) addRow(e)
  renderTotals()
  log.subscribe((e) => {
    addRow(e)
    scheduleTotals()
  })
  return root
}
