import { motion, useTransform, type MotionValue } from 'framer-motion'
import { useId, type CSSProperties, type ReactNode } from 'react'
import { SEAL_COLOR, type Look } from '../../shared/look'

/** All envelope pieces share a 360×232 drawing so they register exactly when layered. */
const FLAP_HEIGHT = 138
const layer = 'absolute inset-0 size-full'
/** Set by EnvelopeFrame: the paper color and the color of its seal and lining. */
const PAPER = 'var(--env)'
const LINING = 'var(--env-lining)'

/** Sizes an envelope and gives every piece inside it the owner's colors. */
export function EnvelopeFrame({ look, className = '', children }: { look: Look; className?: string; children: ReactNode }) {
  return (
    <div
      style={{ '--env': `var(--color-${look.color})`, '--env-lining': `var(--color-${SEAL_COLOR[look.color]})` } as CSSProperties}
      className={`relative aspect-[360/232] w-full [filter:drop-shadow(0_10px_0_rgba(23,19,31,0.1))] ${className}`}
    >
      {children}
    </div>
  )
}

function Checks({ id }: { id: string }) {
  return (
    <pattern id={id} width="26" height="26" patternUnits="userSpaceOnUse">
      <rect width="26" height="26" className="fill-white" />
      <rect width="13" height="13" fill={LINING} />
      <rect x="13" y="13" width="13" height="13" fill={LINING} />
    </pattern>
  )
}

function EnvelopeBack({ lined = false }: { lined?: boolean }) {
  const id = useId()
  return (
    <svg viewBox="0 0 360 232" className={layer} aria-hidden>
      <defs>
        <Checks id={id} />
      </defs>
      <rect width="360" height="232" rx="22" fill={PAPER} />
      {lined && <rect width="360" height="232" rx="22" fill={`url(#${id})`} />}
      <rect width="360" height="232" rx="22" className={lined ? 'fill-ink/15' : 'fill-white/25'} />
    </svg>
  )
}

function EnvelopePocket() {
  return (
    <svg viewBox="0 0 360 232" className={layer} aria-hidden>
      <path d="M0 12L162 116Q180 127 198 116L360 12V210Q360 232 338 232H22Q0 232 0 210Z" fill={PAPER} />
      <path d="M0 12L162 116Q180 127 198 116L360 12V210Q360 232 338 232H22Q0 232 0 210Z" className="fill-ink/10" />
      <path d="M7 226L162 118Q180 105 198 118L353 226Q347 232 338 232H22Q13 232 7 226Z" fill={PAPER} />
      <path d="M7 226L162 118Q180 105 198 118L353 226Q347 232 338 232H22Q13 232 7 226Z" className="fill-white/12" />
    </svg>
  )
}

/** The flap as it lies when open, pointing up. `lined` shows its inside face. */
function EnvelopeFlap({ lined }: { lined: boolean }) {
  const id = useId()
  const shape = 'M22 138H338Q368 138 346 120L200 11Q180 -3 160 11L14 120Q-8 138 22 138Z'
  return (
    <svg viewBox={`0 0 360 ${FLAP_HEIGHT}`} className={`${layer} overflow-visible`} aria-hidden>
      <defs>
        <Checks id={id} />
      </defs>
      <path d={shape} fill={PAPER} />
      <path d={shape} className="fill-white/25" />
      {lined && <path d="M34 138L167 26Q180 16 193 26L326 138Z" fill={`url(#${id})`} />}
    </svg>
  )
}

/** A shut envelope seen from its sealed side. */
export function ClosedEnvelope() {
  return (
    <>
      <EnvelopeBack />
      <EnvelopePocket />
      <div
        className="absolute inset-x-0 top-0 -scale-y-100 [filter:drop-shadow(0_-4px_0_rgba(23,19,31,0.13))]"
        style={{ height: `${(FLAP_HEIGHT / 232) * 100}%` }}
      >
        <EnvelopeFlap lined={false} />
      </div>
    </>
  )
}

export const FLAP_OPEN = 0
export const FLAP_SHUT = -180

/** An envelope whose flap swings with `flap` degrees. `inside` sits between the back and the pocket. */
export function LayeredEnvelope({ flap, inside, children }: { flap: MotionValue<number>; inside: ReactNode; children?: ReactNode }) {
  // Past vertical the flap shows its outside and must cover the pocket instead of sitting behind it.
  const flapZ = useTransform(flap, (deg) => (deg > -90 ? 1 : 4))
  const lining = useTransform(flap, (deg) => (deg > -90 ? 1 : 0))
  // Shut tight, no lining may peek out around the flap's round corners.
  const inner = useTransform(flap, [FLAP_SHUT, FLAP_SHUT + 12], [0, 1])
  return (
    <>
      <EnvelopeBack />
      <motion.div style={{ opacity: inner }} className="absolute inset-0">
        <EnvelopeBack lined />
      </motion.div>
      <div className="absolute inset-0 z-[2]">{inside}</div>
      <div className="pointer-events-none absolute inset-0 z-[3]">
        <EnvelopePocket />
      </div>
      <motion.div
        style={{
          rotateX: flap,
          transformPerspective: 900,
          transformOrigin: 'bottom',
          zIndex: flapZ,
          height: `${(FLAP_HEIGHT / 232) * 100}%`,
        }}
        className="pointer-events-none absolute inset-x-0 bottom-full"
      >
        <EnvelopeFlap lined={false} />
        <motion.div style={{ opacity: lining }} className="absolute inset-0">
          <EnvelopeFlap lined />
        </motion.div>
      </motion.div>
      {children}
    </>
  )
}
