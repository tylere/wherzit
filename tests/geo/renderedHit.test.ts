import { describe, expect, it } from 'vitest'
import { renderedHit } from '../../src/geo/renderedHit'

const fields = { idField: 'adm0_id', nameField: 'adm0_name' }
const niger = { properties: { adm0_id: 'NER-20250224', adm0_name: 'Niger' } }

describe('renderedHit', () => {
  it('returns a hit from the first rendered feature', () => {
    expect(renderedHit([niger], fields, true)).toEqual({ status: 'hit', hitId: 'NER-20250224', hitName: 'Niger' })
  })

  it('no feature over fully loaded tiles is open water', () => {
    expect(renderedHit([], fields, true)).toEqual({ status: 'water' })
  })

  it('no feature while tiles are still loading is unknown (caller falls back to the network check)', () => {
    expect(renderedHit([], fields, false)).toBeNull()
  })

  it('a feature is trusted even if other tiles are still loading', () => {
    expect(renderedHit([niger], fields, false)).toEqual({ status: 'hit', hitId: 'NER-20250224', hitName: 'Niger' })
  })

  it('a feature missing the id field is unknown rather than a bogus hit', () => {
    expect(renderedHit([{ properties: { adm0_name: 'Niger' } }], fields, true)).toBeNull()
  })
})
