import { describe, expect, test, vi } from 'vitest'
import { checkGuess, hitTestTile, type HitSource } from '../../src/geo/hitTest'
import { lngLatToTile } from '../../src/geo/tiles'

// Fixtures are recorded by scripts/record-fixtures.mjs; ?inline gives a data: URL we can fetch.
const fixtures = import.meta.glob('../fixtures/*.mvt', { query: '?inline', import: 'default', eager: true }) as Record<string, string>
const tile = async (name: string) => new Uint8Array(await (await fetch(fixtures[`../fixtures/${name}.mvt`]!)).arrayBuffer())

const fields = { idField: 'adm0_id', nameField: 'adm0_name' }
const source: HitSource = { tileLayer: 'adm0_polygons', tileMaxZoom: 12, ...fields }

async function hit(name: string, lng: number, lat: number) {
  const { px, py } = lngLatToTile(lng, lat, 6)
  return hitTestTile(await tile(name), 'adm0_polygons', px, py, fields)
}

describe('hitTestTile (recorded fixtures)', () => {
  test('Niger interior', async () => {
    expect(lngLatToTile(12.0, 16.0, 6)).toMatchObject({ x: 34, y: 29 })
    expect((await hit('6-34-29', 12.0, 16.0))?.hitName).toMatch(/^Niger$/)
  })
  test('Chad interior', async () => {
    expect((await hit('6-34-29', 16.5, 14.0))?.hitName).toMatch(/^Chad$/)
  })
  test('ocean in coastal tile -> null', async () => {
    expect(lngLatToTile(3.0, 5.8, 6)).toMatchObject({ x: 32, y: 30 })
    expect(await hit('6-32-30', 3.0, 5.8)).toBeNull()
  })
  test('land in coastal tile', async () => {
    expect((await hit('6-32-30', 4.0, 7.5))?.hitName).toMatch(/^Nigeria$/)
  })
  test('missing layer -> null', async () => {
    expect(hitTestTile(await tile('6-34-29'), 'nope', 0.5, 0.5, fields)).toBeNull()
  })
})

describe('checkGuess', () => {
  test('missing tile -> water', async () => {
    expect(await checkGuess({ lng: -30, lat: 0, mapZoom: 8, source, getTile: async () => undefined })).toEqual({ status: 'water' })
  })
  test('fetch failure -> error, not water', async () => {
    const r = await checkGuess({ lng: 12, lat: 16, mapZoom: 8, source, getTile: async () => { throw new Error('net') } })
    expect(r.status).toBe('error')
  })
  test('hit via recorded tile', async () => {
    const bytes = await tile('6-34-29')
    const r = await checkGuess({ lng: 12, lat: 16, mapZoom: 6.4, source, getTile: async () => bytes })
    expect(r).toMatchObject({ status: 'hit', hitName: 'Niger' })
  })
  test('no containing feature -> water', async () => {
    const bytes = await tile('6-32-30')
    const r = await checkGuess({ lng: 3.0, lat: 5.8, mapZoom: 6, source, getTile: async () => bytes })
    expect(r).toEqual({ status: 'water' })
  })
  test('zoom 15 requests z12 tile', async () => {
    const getTile = vi.fn(async (_z: number, _x: number, _y: number) => undefined)
    await checkGuess({ lng: 12, lat: 16, mapZoom: 15.2, source, getTile })
    expect(getTile).toHaveBeenCalledWith(12, expect.any(Number), expect.any(Number))
  })
})
