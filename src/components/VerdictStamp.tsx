import { motion } from 'framer-motion'
import type { Color } from '../../shared/look'
import type { Verdict } from '../../shared/reveal'
import { VERDICT_LABEL } from '../lib/verdicts'

export const VERDICT_COLOR: Record<Verdict, Color> = { done: 'green', partial: 'butter', missed: 'lilac' }

/** Meaning never rests on color alone: tick, half-filled circle, paper plane. */
export function VerdictIcon({ verdict, className = 'size-7' }: { verdict: Verdict; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 fill-none stroke-ink ${className}`} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
      {verdict === 'done' && <path d="M4 13l5.5 5.5L20.5 6" strokeWidth="4.2" />}
      {verdict === 'partial' && (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 3.5a8.5 8.5 0 0 1 0 17z" className="fill-ink" />
        </>
      )}
      {verdict === 'missed' && <path d="M2.5 11.5L21.5 3.5l-5.5 17-4.5-7z" className="fill-ink" />}
    </svg>
  )
}

/** The verdict as a die-cut sticker. `slam` slaps it on hard; otherwise it's simply there. */
export function VerdictStamp({ verdict, slam = false, size = 'large' }: { verdict: Verdict; slam?: boolean; size?: 'large' | 'small' }) {
  const rest = { done: -8, partial: 5, missed: -4 }[verdict]
  const large = size === 'large'
  return (
    <motion.span
      initial={slam ? { scale: 2.8, opacity: 0, rotate: rest - 18 } : false}
      animate={{ scale: 1, opacity: 1, rotate: rest }}
      transition={{ type: 'spring', stiffness: 620, damping: 20, opacity: { duration: 0.08 } }}
      style={{ background: `var(--color-${VERDICT_COLOR[verdict]})` }}
      className={`inline-flex items-center border-white font-display whitespace-nowrap text-ink shadow-sticker ${
        large ? 'gap-2.5 rounded-[1.6rem] border-6 px-5 py-3 text-3xl leading-none' : 'rounded-full border-3 p-1.5'
      }`}
    >
      <VerdictIcon verdict={verdict} className={large ? 'size-8' : 'size-4'} />
      {large ? VERDICT_LABEL[verdict] : <span className="sr-only">{VERDICT_LABEL[verdict]}</span>}
    </motion.span>
  )
}
