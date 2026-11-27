import { describe, expect, it } from 'vitest'
import { featureBounds, pointFromGeometry } from '../../src/map/skipView'

describe('pointFromGeometry', () => {
  it('reads a GeoJSON point', () => {
    expect(pointFromGeometry({ type: 'Point', coordinates: [8.1, 17.6] })).toEqual([8.1, 17.6])
  })
  it('rejects anything else', () => {
    expect(pointFromGeometry(null)).toBeNull()
    expect(pointFromGeometry({ type: 'Polygon', coordinates: [] })).toBeNull()
    expect(pointFromGeometry({ type: 'Point', coordinates: ['a', 1] })).toBeNull()
  })
})

describe('featureBounds', () => {
  const poly = (ring: number[][]) => ({ type: 'Polygon', coordinates: [ring] })

  it('unions all pieces of a feature split across tiles', () => {
    const a = poly([[0, 10], [5, 10], [5, 15], [0, 10]])
    const b = { type: 'MultiPolygon', coordinates: [[[[5, 12], [12, 12], [12, 20], [5, 12]]]] }
    expect(featureBounds([a, b])).toEqual([[0, 10], [12, 20]])
  })

  it('returns null for no geometry', () => {
    expect(featureBounds([])).toBeNull()
  })

  it('returns null when pieces straddle the antimeridian (fitBounds would span the globe)', () => {
    const east = poly([[177, -18], [180, -18], [180, -16], [177, -18]])
    const west = poly([[-180, -18], [-178, -18], [-178, -16], [-180, -18]])
    expect(featureBounds([east, west])).toBeNull()
  })
})
