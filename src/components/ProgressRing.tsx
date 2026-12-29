import { motion, type MotionValue } from 'framer-motion'

/** Clockwise ring from 12 o'clock, driven directly by a 0–1 motion value. */
export function ProgressRing({ progress, strokeWidth, className = '' }: { progress: MotionValue<number>; strokeWidth: number; className?: string }) {
  const r = 50 - strokeWidth / 2
  return (
    <svg viewBox="0 0 100 100" className={`-rotate-90 ${className}`} aria-hidden>
      <circle cx="50" cy="50" r={r} className="fill-none stroke-ink/15" strokeWidth={strokeWidth} />
      <motion.circle cx="50" cy="50" r={r} className="fill-none stroke-ink" strokeWidth={strokeWidth} strokeLinecap="round" style={{ pathLength: progress }} />
    </svg>
  )
}
