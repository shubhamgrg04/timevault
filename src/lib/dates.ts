import { manifestYear } from '../../shared/reveal'

const fmt = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat('en-US', options)
  return (iso: string) => f.format(new Date(iso))
}

export const longDate = fmt({ month: 'short', day: 'numeric', year: 'numeric' })
export const shortDate = fmt({ month: 'short', day: 'numeric' })
export const dateAndTime = fmt({ month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
export const yearOf = (iso: string) => String(new Date(iso).getFullYear())

export const currentManifestYear = (now = new Date()) => manifestYear(now.getFullYear(), now.getMonth())

export function countdownParts(targetIso: string, now: number) {
  const total = Math.max(0, Math.floor((new Date(targetIso).getTime() - now) / 1000))
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor(total / 3600) % 24,
    minutes: Math.floor(total / 60) % 60,
    seconds: total % 60,
  }
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
