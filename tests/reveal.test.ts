import { describe, expect, it } from 'vitest'
import type { RevealEnvelope } from '../shared/api'
import { hasArrived, isVerdict, type Verdict } from '../shared/reveal'
import { isSlug } from '../server/slug'
import { isJudged, scoreLine, bestYear, tally } from '../src/lib/verdicts'

const envelope = (display_name: string, verdicts: (Verdict | null)[], opened = true): RevealEnvelope => ({
  id: display_name,
  display_name,
  created_at: '',
  is_mine: false,
  request: null,
  image_count: verdicts.length,
  opened_at: opened ? '2027-12-31T20:00:00Z' : null,
  images: verdicts.map((verdict, i) => ({ id: `${display_name}${i}`, width: 1, height: 1, verdict, view_url: null })),
})

describe('hasArrived', () => {
  it('is exact for group dates', () => {
    const at = Date.parse('2027-12-31T20:00:00Z')
    expect(hasArrived('2027-12-31T20:00:00.000Z', at - 1)).toBe(false)
    expect(hasArrived('2027-12-31T20:00:00.000Z', at)).toBe(true)
  })

  it('accepts solo dates once they have arrived in the earliest time zone', () => {
    const kiritimati = Date.parse('2027-12-31T20:00:00+14:00')
    expect(hasArrived('2027-12-31T20:00:00', kiritimati - 1)).toBe(false)
    expect(hasArrived('2027-12-31T20:00:00', kiritimati)).toBe(true)
  })
})

describe('scoring', () => {
  it('counts and phrases results', () => {
    expect(tally(envelope('a', ['done', 'done', 'partial', null]).images)).toEqual({ done: 2, partial: 1, missed: 0 })
    expect(scoreLine({ done: 3, partial: 0, missed: 0 }, 2028)).toBe('All 3 came true.')
    expect(scoreLine({ done: 1, partial: 0, missed: 0 }, 2028)).toBe('It came true.')
    expect(scoreLine({ done: 1, partial: 1, missed: 1 }, 2028)).toBe('1 of 3 came true.')
    expect(scoreLine({ done: 0, partial: 1, missed: 1 }, 2028)).toBe('Halfway still counts.')
    expect(scoreLine({ done: 0, partial: 0, missed: 2 }, 2028)).toBe("There's always 2028.")
  })

  it('knows when an envelope is finished', () => {
    expect(isJudged(envelope('a', ['done', null]))).toBe(false)
    expect(isJudged(envelope('a', [], false))).toBe(false)
    expect(isJudged(envelope('a', ['missed']))).toBe(true)
  })

  it('names a winner only when there is a clear one', () => {
    expect(bestYear([envelope('A', ['done']), envelope('B', ['done', 'done']), envelope('C', ['missed'])])).toEqual({
      names: 'B',
      done: 2,
      total: 2,
    })
    expect(bestYear([envelope('A', ['done']), envelope('B', ['done'])])!.names).toBe('A and B')
    expect(bestYear([envelope('A', ['missed']), envelope('B', ['missed'])])).toBeNull()
    expect(bestYear([envelope('A', ['done'])])).toBeNull()
  })
})

it('validates verdicts and redirect slugs', () => {
  expect(isVerdict('done')).toBe(true)
  expect(isVerdict('won')).toBe(false)
  expect(isSlug('2027-us-x4k9')).toBe(true)
  for (const bad of ['//evil.example', '../vault', 'a/b', '', null]) expect(isSlug(bad)).toBe(false)
})
