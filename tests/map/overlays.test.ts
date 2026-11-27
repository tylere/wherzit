import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Map as MlMap } from 'maplibre-gl'
import { SOURCES } from '../../src/config/sources'
import { flashFound, flashReveal, setFound } from '../../src/map/overlays'

const idField = SOURCES['fieldmaps-adm0']!.idField
const filterOf = (ids: string[]) => ['in', ['to-string', ['get', idField]], ['literal', ids]]

function fakeMap() {
  const setFilter = vi.fn()
  return { map: { setFilter } as unknown as MlMap, setFilter }
}

describe('setFound', () => {
  it('outlines every found place (no fill)', () => {
    const { map, setFilter } = fakeMap()
    setFound(map, ['a', 'b'])
    expect(setFilter).toHaveBeenCalledExactlyOnceWith('found', filterOf(['a', 'b']))
  })
})

describe('flashFound', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('fills the just-found place, then clears it after 10 s', () => {
    const { map, setFilter } = fakeMap()
    flashFound(map, 'x')
    expect(setFilter).toHaveBeenLastCalledWith('found-fill', filterOf(['x']))
    vi.advanceTimersByTime(9_999)
    expect(setFilter).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1)
    expect(setFilter).toHaveBeenLastCalledWith('found-fill', filterOf([]))
  })

  it('null clears the fill at once and cancels the pending clear', () => {
    const { map, setFilter } = fakeMap()
    flashFound(map, 'x')
    flashFound(map, null)
    expect(setFilter).toHaveBeenLastCalledWith('found-fill', filterOf([]))
    vi.advanceTimersByTime(20_000)
    expect(setFilter).toHaveBeenCalledTimes(2)
  })
})

describe('flashReveal', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('sets the reveal filter, then clears it after 15 s', () => {
    const { map, setFilter } = fakeMap()
    flashReveal(map, 'x')
    expect(setFilter).toHaveBeenLastCalledWith('reveal', filterOf(['x']))
    vi.advanceTimersByTime(14_999)
    expect(setFilter).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1)
    expect(setFilter).toHaveBeenCalledTimes(2)
    expect(setFilter).toHaveBeenLastCalledWith('reveal', filterOf([]))
  })

  it('restarts the timer on a second call within the window', () => {
    const { map, setFilter } = fakeMap()
    flashReveal(map, 'x')
    vi.advanceTimersByTime(2000)
    flashReveal(map, 'y')
    vi.advanceTimersByTime(14_000)
    expect(setFilter).toHaveBeenCalledTimes(2)
    expect(setFilter).toHaveBeenLastCalledWith('reveal', filterOf(['y']))
    vi.advanceTimersByTime(1000)
    expect(setFilter).toHaveBeenCalledTimes(3)
    expect(setFilter).toHaveBeenLastCalledWith('reveal', filterOf([]))
    vi.advanceTimersByTime(20_000)
    expect(setFilter).toHaveBeenCalledTimes(3)
  })
})
