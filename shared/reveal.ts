/**
 * Capsules target the turn of the year: anything sealed in November or December
 * is for the year ahead, anything earlier is for the year in progress.
 */
export function manifestYear(year: number, monthIndex: number): number {
  return monthIndex >= 10 ? year + 1 : year
}

/**
 * Solo capsules have no stored reveal date. Theirs is Dec 31, 8 PM wherever the
 * owner is, expressed as an ISO string with no offset ("floating" local time).
 */
export function soloRevealAt(createdAtIso: string): string {
  const d = new Date(createdAtIso)
  return `${manifestYear(d.getUTCFullYear(), d.getUTCMonth())}-12-31T20:00:00`
}

export const VERDICTS = ['done', 'partial', 'missed'] as const
export type Verdict = (typeof VERDICTS)[number]
export const isVerdict = (v: unknown): v is Verdict => (VERDICTS as readonly unknown[]).includes(v)

const FURTHEST_AHEAD_MS = 14 * 60 * 60 * 1000

/**
 * Whether a capsule may be opened. Floating (solo) dates carry no zone, so the server
 * accepts them once it is that time anywhere on Earth; the client checks local time.
 */
export function hasArrived(revealAt: string, now = Date.now()): boolean {
  if (/(Z|[+-]\d{2}:\d{2})$/.test(revealAt)) return Date.parse(revealAt) <= now
  return Date.parse(`${revealAt}Z`) - FURTHEST_AHEAD_MS <= now
}
