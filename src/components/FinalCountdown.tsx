import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import { COLORS } from '../../shared/look'
import { buzz } from '../lib/motion'

const colorAt = (seconds: number) => `var(--color-${COLORS[seconds % COLORS.length]!})`

/** The last ten seconds take over the screen, a new color every beat. */
export function FinalCountdown({ seconds }: { seconds: number }) {
  useEffect(() => buzz(seconds <= 3 ? [30, 30, 30] : 15), [seconds])
  return (
    <motion.div
      initial={{ clipPath: 'circle(0% at 50% 50%)' }}
      animate={{ clipPath: 'circle(150% at 50% 50%)' }}
      exit={{ opacity: 0, scale: 1.3 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      role="timer"
      aria-label={`${seconds} seconds`}
      style={{ background: colorAt(seconds + 1) }}
      className="fixed inset-0 z-40 grid place-items-center overflow-hidden"
    >
      <motion.span
        key={`wipe-${seconds}`}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
        style={{ background: colorAt(seconds) }}
        className="absolute size-[150vmax] rounded-full"
        aria-hidden
      />
      <AnimatePresence mode="popLayout">
        <motion.span
          key={seconds}
          initial={{ scale: 0.2, rotate: seconds % 2 ? 30 : -30 }}
          animate={{ scale: 1, rotate: seconds % 2 ? 4 : -4 }}
          exit={{ scale: 2.4, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 16 }}
          className="relative font-display text-[min(80vw,75dvh)] leading-none"
          aria-hidden
        >
          {seconds}
        </motion.span>
      </AnimatePresence>
    </motion.div>
  )
}
