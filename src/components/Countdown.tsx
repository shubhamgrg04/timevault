import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { countdownParts } from '../lib/dates'

export function useNow(intervalMs: number) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(t)
  }, [intervalMs])
  return now
}

const two = (n: number) => String(n).padStart(2, '0')

/** One big number that matters, with the clock ticking beside it. */
export function Countdown({ to }: { to: string }) {
  const { days, hours, minutes, seconds } = countdownParts(to, useNow(1000))
  return (
    <div role="timer" aria-label={`${days} days until the reveal`} className="flex items-end gap-4">
      <span aria-hidden className="font-display text-8xl leading-[0.8] sm:text-9xl">
        {days}
      </span>
      <span aria-hidden className="pb-0.5 text-lg leading-tight font-bold">
        {days === 1 ? 'day' : 'days'} and
        <span className="flex tabular-nums">
          {two(hours)}:{two(minutes)}:
          <motion.span key={seconds} initial={{ y: -7, opacity: 0.4 }} animate={{ y: 0, opacity: 1 }}>
            {two(seconds)}
          </motion.span>
        </span>
      </span>
    </div>
  )
}
