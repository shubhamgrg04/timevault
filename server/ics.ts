/** Minimal RFC 5545 builder for a single one-hour reveal event. */

export interface RevealEvent {
  uid: string
  summary: string
  description: string
  url: string
  /** UTC ISO timestamp, or offset-less ISO for floating local time. */
  startsAt: string
  createdAt?: Date
  /** Raise it, with the same uid, to replace an invite sent earlier. */
  sequence?: number
}

const HOUR_MS = 60 * 60 * 1000

export const escapeText = (text: string) =>
  text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/\p{Cc}/gu, '')

/** Folds at 75 octets without splitting a multi-byte character. */
export function foldLine(line: string): string {
  const encoder = new TextEncoder()
  let out = ''
  let width = 0
  for (const char of line) {
    const size = encoder.encode(char).length
    if (width + size > 75) {
      out += '\r\n '
      width = 1
    }
    out += char
    width += size
  }
  return out
}

const compact = (d: Date) => d.toISOString().replace(/\.\d{3}/, '').replace(/[-:]/g, '')

function dateTimes(startsAt: string): [string, string] {
  const floating = !/(Z|[+-]\d{2}:\d{2})$/.test(startsAt)
  const start = new Date(floating ? `${startsAt}Z` : startsAt)
  const stamps = [start, new Date(start.getTime() + HOUR_MS)].map(compact) as [string, string]
  return floating ? [stamps[0].slice(0, -1), stamps[1].slice(0, -1)] : stamps
}

export function buildIcs(event: RevealEvent): string {
  const [start, end] = dateTimes(event.startsAt)
  const uri = event.url.replace(/[\p{Cc}\s]/gu, '')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Timevault//Reveal//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${escapeText(event.uid)}`,
    `SEQUENCE:${event.sequence ?? 0}`,
    `DTSTAMP:${compact(event.createdAt ?? new Date())}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${escapeText(event.summary)}`,
    `DESCRIPTION:${escapeText(event.description)}`,
    `URL:${uri}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(event.summary)}`,
    'TRIGGER:-P1D',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .map((line) => `${foldLine(line)}\r\n`)
    .join('')
}
