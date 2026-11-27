import { describe, expect, it } from 'vitest'
import { SOURCES } from '../../src/config/sources'
import { buildStyle } from '../../src/map/style'

const source = SOURCES['fieldmaps-adm0']!
const style = buildStyle(source)
const layer = (id: string) => style.layers.find((l) => l.id === id)

describe('buildStyle', () => {
  it('starts with both hint layers hidden', () => {
    for (const id of ['hint-borders', 'hint-labels']) {
      expect(layer(id)?.layout?.visibility).toBe('none')
    }
  })

  it('has no road, boundary or highway layers', () => {
    for (const l of style.layers) expect(l.id).not.toMatch(/road|boundary|highway/)
  })

  it('has an invisible, queryable fill of quiz polygons for instant guess checks', () => {
    const l = layer('hit-area') as { type: string; source: string; layout?: { visibility?: string }; paint?: Record<string, unknown> }
    expect(l.type).toBe('fill')
    expect(l.source).toBe('quiz')
    expect(l.layout?.visibility).not.toBe('none')
    expect(l.paint?.['fill-opacity']).toBe(0)
  })

  it('fills found places, so a correct guess shows even when zoomed in past the borders', () => {
    const l = layer('found-fill') as { type: string; source: string; paint?: Record<string, unknown> }
    expect(l.type).toBe('fill')
    expect(l.source).toBe('quiz')
    expect(l.paint?.['fill-opacity']).toBeGreaterThan(0)
  })

  it('draws wrong guesses under found places, so a later correct find shows green', () => {
    const ids = style.layers.map((l) => l.id)
    expect(ids.indexOf('wrong')).toBeLessThan(ids.indexOf('found-fill'))
  })

  it('draws hint borders white and thick enough to see over imagery', () => {
    const paint = (layer('hint-borders') as { paint?: Record<string, unknown> }).paint
    expect(paint?.['line-color']).toBe('#ffffff')
    expect(paint?.['line-width']).toBeGreaterThanOrEqual(2.5)
  })

  it('uses the globe projection', () => {
    expect(style.projection?.type).toBe('globe')
  })

  it('points the quiz source at the pmtiles archive', () => {
    const quiz = style.sources.quiz as { type: string; url: string }
    expect(quiz.type).toBe('vector')
    expect(quiz.url.startsWith('pmtiles://')).toBe(true)
    expect(quiz.url.endsWith('adm0_polygons.pmtiles')).toBe(true)
  })

  it('credits every source with an attribution', () => {
    const attr = (id: string) => (style.sources[id] as { attribution?: string }).attribution
    expect(attr('satellite')).toMatch(/Esri.*Maxar.*Earthstar Geographics/)
    expect(attr('terrain-dem')).toMatch(/AWS Terrain Tiles.*USGS.*NASA/)
    expect(attr('openmaptiles')).toMatch(/OpenStreetMap contributors.*OpenFreeMap/)
    expect(attr('quiz')).toMatch(/U\.S\. Department of State.*FieldMaps/)
  })

  it('orders layers as specified and starts found/reveal empty', () => {
    expect(style.layers.map((l) => l.id)).toEqual([
      'background', 'satellite', 'hit-area', 'hint-borders', 'wrong-fill', 'wrong', 'found-fill', 'found', 'reveal', 'guesses', 'hint-labels',
    ])
    const empty = ['in', ['to-string', ['get', source.idField]], ['literal', []]]
    expect(layer('found-fill')).toMatchObject({ filter: empty })
    expect(layer('found')).toMatchObject({ filter: empty })
    expect(layer('reveal')).toMatchObject({ filter: empty })
    expect(layer('wrong-fill')).toMatchObject({ filter: empty })
    expect(layer('wrong')).toMatchObject({ filter: empty })
  })
})
