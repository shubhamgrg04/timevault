import { isValidEmail, MAX_BLUR_CHARS, MAX_REVEAL_YEARS, type AllowedMime } from '../shared/limits'
import { HttpError } from './http'

const bad = (message: string) => new HttpError(400, 'invalid_input', message)

/** Trims, collapses whitespace, and drops control and bidi-override characters. */
export function cleanText(value: unknown, field: string, max: number): string {
  const text = typeof value === 'string'
    ? value
        .replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ')
        .replace(/[\u202A-\u202E\u2066-\u2069]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
    : ''
  if (!text) throw bad(`${field} is required.`)
  if ([...text].length > max) throw bad(`${field} must be ${max} characters or fewer.`)
  return text
}

export function cleanEmail(value: unknown): string {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (!isValidEmail(email)) throw bad('Enter a valid email address.')
  return email
}

export function cleanRevealAt(value: unknown, now = Date.now()): string {
  const date = new Date(typeof value === 'string' ? value : NaN)
  if (Number.isNaN(date.getTime())) throw bad('Choose a valid reveal date.')
  if (date.getTime() <= now) throw bad('The reveal date must be in the future.')
  const latest = new Date(now)
  latest.setUTCFullYear(latest.getUTCFullYear() + MAX_REVEAL_YEARS)
  if (date > latest) throw bad(`The reveal date must be within ${MAX_REVEAL_YEARS} years.`)
  return date.toISOString()
}

/** Identify the image from its bytes; the declared MIME type is attacker-controlled. */
export function sniffMime(b: Uint8Array): AllowedMime | null {
  const starts = (sig: number[], at = 0) => sig.every((v, i) => b[at + i] === v)
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png'
  if (starts([0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp'
  return null
}

export function cleanBlur(value: unknown): string {
  if (
    typeof value !== 'string' ||
    value.length > MAX_BLUR_CHARS ||
    !/^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
  ) {
    throw bad('Each manifestation needs a blurred preview.')
  }
  return value
}

/** Parses "1179x2556". Dimensions are a layout hint only, so junk becomes null. */
export function parseDimensions(value: unknown): [number, number] | [null, null] {
  const m = typeof value === 'string' ? /^([1-9]\d{0,4})x([1-9]\d{0,4})$/.exec(value) : null
  return m ? [Number(m[1]), Number(m[2])] : [null, null]
}

/** The wall-clock time there, in the same offset-less form solo dates use. */
export function localTime(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(iso))
  const at = (type: string) => parts.find((p) => p.type === type)!.value
  return `${at('year')}-${at('month')}-${at('day')}T${at('hour')}:${at('minute')}:${at('second')}`
}

export function cleanTimeZone(...candidates: unknown[]): string {
  for (const tz of candidates) {
    if (typeof tz !== 'string' || !tz) continue
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: tz })
      return tz
    } catch {
      // Unknown zone: try the next candidate.
    }
  }
  return 'UTC'
}
