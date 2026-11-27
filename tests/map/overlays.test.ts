import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Map as MlMap } from 'maplibre-gl'
import { SOURCES } from '../../src/config/sources'
import { flashFound, flashReveal, flashWrong, setFound, setWrong } from '../../src/map/overlays'

const idField = SOURCES['fieldmaps-adm0']!.idField
const filterOf = (ids: string[]) => ['in', ['to-string', ['get', idField]], ['literal', ids]]

function fakeMap() {
  const setFilter = vi.fn()
  const setPaintProperty = vi.fn()
  return { map: { setFilter, setPaintProperty } as unknown as MlMap, setFilter, setPaintProperty }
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

describe('setWrong', () => {
  it('outlines every wrongly guessed place, permanently', () => {
    const { map, setFilter } = fakeMap()
    setWrong(map, ['a', 'b'])
    expect(setFilter).toHaveBeenCalledExactlyOnceWith('wrong', filterOf(['a', 'b']))
  })
})

describe('flashWrong', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('fills the wrongly guessed place at once, fades the fill from 9 s to 10 s, then clears it (outline untouched)', () => {
    const { map, setFilter, setPaintProperty } = fakeMap()
    flashWrong(map, 'x')
    expect(setFilter).toHaveBeenCalledExactlyOnceWith('wrong-fill', filterOf(['x']))
    expect(setPaintProperty).toHaveBeenCalledWith('wrong-fill', 'fill-opacity-transition', { duration: 0, delay: 0 })
    expect(setPaintProperty).toHaveBeenCalledWith('wrong-fill', 'fill-opacity', 0.35)
    setPaintProperty.mockClear()
    setFilter.mockClear()

    vi.advanceTimersByTime(8_999)
    expect(setPaintProperty).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(setPaintProperty).toHaveBeenCalledWith('wrong-fill', 'fill-opacity-transition', { duration: 1000, delay: 0 })
    expect(setPaintProperty).toHaveBeenCalledWith('wrong-fill', 'fill-opacity', 0)
    expect(setFilter).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1_000)
    expect(setFilter).toHaveBeenCalledExactlyOnceWith('wrong-fill', filterOf([]))
    for (const c of [...setFilter.mock.calls, ...setPaintProperty.mock.calls]) expect(c[0]).toBe('wrong-fill')
  })

  it('a second wrong guess replaces the first and restarts the clock', () => {
    const { map, setFilter } = fakeMap()
    flashWrong(map, 'x')
    vi.advanceTimersByTime(9_500)
    flashWrong(map, 'y')
    setFilter.mockClear()
    vi.advanceTimersByTime(9_999)
    expect(setFilter).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(setFilter).toHaveBeenCalledWith('wrong-fill', filterOf([]))
  })

  it('null clears the fill now and cancels the pending fade', () => {
    const { map, setFilter } = fakeMap()
    flashWrong(map, 'x')
    flashWrong(map, null)
    expect(setFilter).toHaveBeenLastCalledWith('wrong-fill', filterOf([]))
    setFilter.mockClear()
    vi.advanceTimersByTime(20_000)
    expect(setFilter).not.toHaveBeenCalled()
  })
})
