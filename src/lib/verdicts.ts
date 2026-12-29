import type { RevealEnvelope, RevealImage } from '../../shared/api'
import { VERDICTS, type Verdict } from '../../shared/reveal'

export const VERDICT_LABEL: Record<Verdict, string> = {
  done: 'Came true',
  partial: 'Halfway',
  missed: 'Not this year',
}

export type Tally = Record<Verdict, number>

export function tally(images: Pick<RevealImage, 'verdict'>[]): Tally {
  const counts: Tally = { done: 0, partial: 0, missed: 0 }
  for (const { verdict } of images) if (verdict) counts[verdict]++
  return counts
}

/** Yours, or its owner said yes to you: either way you can open it and mark it. */
export const canOpen = (e: Pick<RevealEnvelope, 'is_mine' | 'request'>) => e.is_mine || e.request === 'approved'

export const isJudged = (e: Pick<RevealEnvelope, 'opened_at' | 'images'>) =>
  !!e.opened_at && e.images.length > 0 && e.images.every((i) => i.verdict)

export function scoreLine({ done, partial, missed }: Tally, nextYear: number): string {
  const total = done + partial + missed
  if (done === total) return total === 1 ? 'It came true.' : `All ${total} came true.`
  if (done > 0) return `${done} of ${total} came true.`
  if (partial > 0) return 'Halfway still counts.'
  return `There's always ${nextYear}.`
}

/** Best hit rate, halfway counting for half. Null when nobody scored or it's a crowd. */
export function bestYear(envelopes: RevealEnvelope[]): { names: string; done: number; total: number } | null {
  const scored = envelopes.filter(isJudged).map((e) => {
    const t = tally(e.images)
    return { name: e.display_name, done: t.done, total: e.images.length, rate: (t.done + t.partial / 2) / e.images.length }
  })
  const best = Math.max(0, ...scored.map((s) => s.rate))
  // On equal rates, more manifestations is the braver score.
  const most = Math.max(0, ...scored.filter((s) => s.rate === best).map((s) => s.total))
  const winners = scored.filter((s) => s.rate === best && s.total === most)
  if (!best || scored.length < 2 || winners.length > 2) return null
  return { names: winners.map((w) => w.name).join(' and '), done: winners[0]!.done, total: most }
}

export { VERDICTS }
