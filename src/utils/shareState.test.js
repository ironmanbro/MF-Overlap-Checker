import { describe, expect, it } from 'vitest'
import { decodeState, encodeState } from './shareState.js'

describe('shareState', () => {
  it('round-trips funds that came from search', () => {
    const slots = [{ schemeCode: '120166' }, null, { schemeCode: '118955' }, { isSample: true, schemeCode: '1' }]
    const s = encodeState(slots, [30, 20, 70, 0])
    expect(s).toBe('s=120166:30,118955:70')
    expect(decodeState('?' + s)).toEqual({ codes: ['120166', '118955'], alloc: [30, 70] })
  })
  it('ignores junk, defaults a bad weight to 20 and caps at 5', () => {
    expect(decodeState('s=abc:5,12:5,123456:x').codes).toEqual(['123456'])
    expect(decodeState('s=123456:x').alloc).toEqual([20])
    expect(decodeState('s=11111,22222,33333,44444,55555,66666').codes).toHaveLength(5)
  })
  it('still reads legacy ?f=&a= links', () => {
    expect(decodeState('?f=120166.118955&a=30.70')).toEqual({ codes: ['120166', '118955'], alloc: [30, 70] })
  })
  it('is empty with nothing shareable', () => {
    expect(encodeState([null, { fundName: 'uploaded' }], [20, 20])).toBe('')
  })
})
