import { describe, expect, it } from 'vitest'
import { EXAMPLES, nudge } from '../shared/nudge'

describe('nudge', () => {
  it('asks a fitting question of vague ones', () => {
    expect(nudge('Travel more')).toBe('How many trips?')
    expect(nudge('start running')).toBe('How far?')
    expect(nudge('Save more money')).toBe('How much?')
    expect(nudge('be a better friend')).toBe('How will you know you did it?')
  })

  it('leaves specific ones alone', () => {
    const fine = ['Run a half marathon', 'Run a 5k', 'Get a 70 LPA job', 'Get married', 'Start a company', 'Read 12 more books', 'Travel more than once', '']
    for (const text of [...fine, ...EXAMPLES.map(([, good]) => good)]) expect(nudge(text), text).toBeNull()
  })
})
