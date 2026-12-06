import { describe, expect, it } from 'vitest'
import { overlapVerdict } from './verdict.js'

const f = (label, isins) => ({ label, holdings: isins.map((isin) => ({ isin })) })

describe('overlapVerdict', () => {
  it('picks the most overlapping pair and grades it', () => {
    const funds = [f('A', ['1', '2']), f('B', ['1', '2']), f('C', ['9'])]
    const m = [[1, 0.8, 0], [0.8, 1, 0.1], [0, 0.1, 1]]
    const v = overlapVerdict(funds, m)
    expect(v.level).toBe('high')
    expect(v.pct).toBe(80)
    expect(v.text).toContain('A and B')
    expect(v.text).toContain('2 common stocks')
  })
  it('returns null for fewer than two funds', () => {
    expect(overlapVerdict([f('A', ['1'])], [[1]])).toBeNull()
  })
  it('grades low and moderate', () => {
    const funds = [f('A', ['1']), f('B', ['2'])]
    expect(overlapVerdict(funds, [[1, 0.1], [0.1, 1]]).level).toBe('low')
    expect(overlapVerdict(funds, [[1, 0.4], [0.4, 1]]).level).toBe('moderate')
  })
})
