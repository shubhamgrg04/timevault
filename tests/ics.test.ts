import { describe, expect, it } from 'vitest'
import { buildIcs } from '../server/ics'

const base = {
  uid: 'abc@timefold',
  summary: 'Unseal Us — Timevault',
  description: 'Open: https://timefold.app/g/us-x4k9',
  url: 'https://timefold.app/g/us-x4k9',
  startsAt: '2028-01-01T04:00:00.000Z',
  createdAt: new Date('2026-12-28T10:00:00Z'),
}
const unfold = (ics: string) => ics.replace(/\r\n /g, '')

describe('buildIcs', () => {
  it('writes a one-hour UTC event with a day-before alarm', () => {
    const ics = buildIcs(base)
    expect(ics).toContain('METHOD:PUBLISH\r\n')
    expect(ics).toContain('DTSTAMP:20261228T100000Z\r\n')
    expect(ics).toContain('DTSTART:20280101T040000Z\r\n')
    expect(ics).toContain('DTEND:20280101T050000Z\r\n')
    expect(ics).toContain('TRIGGER:-P1D\r\n')
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
  })

  it('keeps solo events in floating local time', () => {
    const ics = buildIcs({ ...base, startsAt: '2027-12-31T20:00:00' })
    expect(ics).toContain('DTSTART:20271231T200000\r\n')
    expect(ics).toContain('DTEND:20271231T210000\r\n')
  })

  it('cannot be injected through a group name', () => {
    const ics = unfold(buildIcs({ ...base, summary: 'x\r\nATTENDEE:mailto:a@b.co\nEND:VEVENT; a, b\\' }))
    expect(ics).toContain('SUMMARY:x\\nATTENDEE:mailto:a@b.co\\nEND:VEVENT\\; a\\, b\\\\\r\n')
    expect(ics.match(/^END:VEVENT/gm)).toHaveLength(1)
    expect(ics).not.toMatch(/^ATTENDEE/m)
  })

  it('folds at 75 octets without breaking multi-byte characters', () => {
    const summary = '🎉é'.repeat(40)
    const ics = buildIcs({ ...base, summary })
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
    expect(unfold(ics)).toContain(`SUMMARY:${summary}\r\n`)
  })
})
