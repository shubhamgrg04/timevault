import { motion } from 'framer-motion'
import { VERDICTS, type Verdict } from '../../shared/reveal'
import { VERDICT_LABEL } from '../lib/verdicts'
import { VERDICT_COLOR, VerdictIcon } from './VerdictStamp'

const LEAN: Record<Verdict, number> = { done: -4, partial: 2, missed: 4 }

export function VerdictPicker({
  picked,
  disabled,
  onPick,
}: {
  /** The one just pressed, which stays bright while the others fade. */
  picked?: Verdict | null
  disabled?: boolean
  onPick: (verdict: Verdict, from: Element) => void
}) {
  return (
    <div className="grid w-full max-w-md grid-cols-3 gap-2.5" role="group" aria-label="How did this one turn out?">
      {VERDICTS.map((verdict, i) => (
        <motion.button
          key={verdict}
          type="button"
          disabled={disabled}
          onClick={(e) => onPick(verdict, e.currentTarget)}
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: disabled && picked !== verdict ? 0.3 : 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 18, delay: disabled ? 0 : i * 0.06 }}
          whileHover={{ y: -6, rotate: LEAN[verdict] }}
          whileTap={{ y: 5, scale: 0.92 }}
          style={{ background: `var(--color-${VERDICT_COLOR[verdict]})` }}
          className={`flex min-h-24 flex-col items-center justify-center gap-2 rounded-3xl px-1 leading-tight font-bold ${picked === verdict ? 'outline-4 -outline-offset-4 outline-white' : ''}`}
        >
          <VerdictIcon verdict={verdict} />
          {VERDICT_LABEL[verdict]}
        </motion.button>
      ))}
    </div>
  )
}

/** The same choice as one slim bar, for changing a verdict that's already been given. */
export function VerdictSwitch({ current, disabled, onPick }: { current: Verdict | null; disabled: boolean; onPick: (verdict: Verdict, from: Element) => void }) {
  return (
    <div className="grid w-full max-w-lg grid-cols-3 rounded-[1.75rem] bg-white p-1.5" role="group" aria-label="How did this one turn out?">
      {VERDICTS.map((verdict) => (
        <button
          key={verdict}
          type="button"
          disabled={disabled}
          aria-pressed={current === verdict}
          onClick={(e) => onPick(verdict, e.currentTarget)}
          className="relative flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-[1.4rem] text-[0.8rem] font-bold whitespace-nowrap transition-colors enabled:hover:bg-ink/10 sm:flex-row sm:gap-2 sm:text-base"
        >
          {current === verdict && (
            <motion.span
              layoutId="verdict"
              transition={{ type: 'spring', stiffness: 500, damping: 32 }}
              style={{ background: `var(--color-${VERDICT_COLOR[verdict]})` }}
              className="absolute inset-0 rounded-[1.4rem]"
            />
          )}
          <VerdictIcon verdict={verdict} className="relative size-5" />
          <span className="relative">{VERDICT_LABEL[verdict]}</span>
        </button>
      ))}
    </div>
  )
}
