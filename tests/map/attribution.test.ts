import { expect, it, vi } from 'vitest'
import { collapseAttribution } from '../../src/map/attribution'

function fakes(initial: string[]) {
  const classes = new Set(initial)
  const el = { classList: { contains: (c: string) => classes.has(c), remove: (c: string) => classes.delete(c) } }
  const handlers: (() => void)[] = []
  const map = {
    on: vi.fn((_e: string, h: () => void) => handlers.push(h)),
    off: vi.fn((_e: string, h: () => void) => handlers.splice(handlers.indexOf(h), 1)),
  }
  return { classes, el, map, fire: () => [...handlers].forEach((h) => h()), handlers }
}

it('collapses an already-compact attribution at once', () => {
  const f = fakes(['maplibregl-compact', 'maplibregl-compact-show'])
  collapseAttribution(f.map, f.el)
  expect(f.classes.has('maplibregl-compact-show')).toBe(false)
  expect(f.handlers).toHaveLength(0)
})

it('waits until MapLibre makes it compact (attribution empty at first), then collapses once', () => {
  const f = fakes(['maplibregl-attrib-empty'])
  collapseAttribution(f.map, f.el)
  expect(f.handlers).toHaveLength(1)
  f.classes.add('maplibregl-compact').add('maplibregl-compact-show') // MapLibre opens it when sources arrive
  f.fire()
  expect(f.classes.has('maplibregl-compact-show')).toBe(false)
  expect(f.handlers).toHaveLength(0)
})
