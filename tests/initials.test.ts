import { expect, it } from 'vitest'
import { initials } from '../shared/initials'

it('makes a badge from a name, or from the email without one', () => {
  expect(initials('Maya', 'x@example.com')).toBe('M')
  expect(initials('Maya de la Cruz', 'x@example.com')).toBe('MC')
  expect(initials('  élodie 🎉 ', 'x@example.com')).toBe('É')
  expect(initials('🎉', 'sam.lee@example.com')).toBe('SL')
  expect(initials(null, 'theo@example.com')).toBe('T')
  expect(initials(null, '_@example.com')).toBe('?')
})
