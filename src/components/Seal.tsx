import { motion, useTransform, type MotionValue } from 'framer-motion'
import { type Color, type Shape } from '../../shared/look'

const ring = (radius: (angle: number) => number) =>
  `M${Array.from({ length: 120 }, (_, i) => {
    const a = (i / 120) * Math.PI * 2 - Math.PI / 2
    const r = radius(a + Math.PI / 2)
    return `${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`
  }).join('L')}Z`

const OUTLINE: Record<Shape, string> = {
  flower: ring((a) => 36 + 11 * Math.abs(Math.cos(3 * a))),
  star: ring((a) => 39.5 + 7.5 * Math.cos(5 * a)),
  heart: 'M50 92C16 68 2 50 5 30C8 9 36 3 50 24C64 3 92 9 95 30C98 50 84 68 50 92Z',
  clover: ring((a) => 34 + 13 * Math.abs(Math.sin(2 * a))),
  burst: ring((a) => 42.5 + 3.6 * Math.cos(14 * a)),
  pebble: ring((a) => 43 + 2.6 * Math.cos(3 * a + 0.6)),
}

export type Mood = 'asleep' | 'awake' | 'nope' | 'oops' | 'shocked' | 'happy' | 'peeking'

const line = { fill: 'none', className: 'stroke-ink', strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const CLOSED = 'M31 47q6.5 7 13 0M56 47q6.5 7 13 0'
const SMILE = 'M42 59q8 8 16 0'
const eye = (x: number, rx = 4.6, ry = 6.6) => (
  <g>
    <ellipse cx={x} cy="47" rx={rx} ry={ry} className="fill-ink" />
    <circle cx={x + 1.6} cy={47 - ry * 0.4} r="1.6" className="fill-white" />
  </g>
)

const FACE: Record<Mood, React.ReactNode> = {
  asleep: (
    <>
      <path d={CLOSED} {...line} />
      <path d="M46 60q4 3.5 8 0" {...line} />
    </>
  ),
  awake: (
    <>
      {eye(38)}
      {eye(62)}
      <path d={SMILE} {...line} />
    </>
  ),
  peeking: (
    <>
      <path d="M31 47q6.5 7 13 0" {...line} />
      {eye(62)}
      <path d="M45 61h10" {...line} />
    </>
  ),
  nope: (
    <>
      <path d="M31 42l13 4M69 42l-13 4" {...line} />
      <circle cx="39" cy="50" r="3.6" className="fill-ink" />
      <circle cx="61" cy="50" r="3.6" className="fill-ink" />
      <path d="M43 64q7-6 14 0" {...line} />
    </>
  ),
  oops: (
    <>
      <path d="M30 40l11-4M70 40l-11-4" {...line} />
      {eye(38, 4.2, 5.6)}
      {eye(62, 4.2, 5.6)}
      <path d="M40 63q3.4-5 6.7 0t6.7 0t6.7 0" {...line} />
    </>
  ),
  shocked: (
    <>
      {eye(37, 6, 8.5)}
      {eye(63, 6, 8.5)}
      <ellipse cx="50" cy="65" rx="4.5" ry="5.5" className="fill-ink" />
    </>
  ),
  happy: (
    <>
      <path d="M31 49q6.5-9 13 0M56 49q6.5-9 13 0" {...line} />
      <path d="M39 57h22q-1 15-11 15t-11-15Z" className="fill-ink" />
      <path d="M44 68q6-5 12 0q-2 4-6 4t-6-4Z" className="fill-tomato" />
    </>
  ),
}

/**
 * The little guard on every envelope. Asleep while sealed, awake when it's time.
 * Pass `openness` (0 shut – 1 wide) to drive its eyelids directly during a hold.
 */
export function Seal({
  shape,
  color,
  mood = 'asleep',
  openness,
  snore = false,
  className = '',
}: {
  shape: Shape
  color: Color
  mood?: Mood
  openness?: MotionValue<number>
  snore?: boolean
  className?: string
}) {
  const fill = `var(--color-${color})`
  return (
    <svg viewBox="0 0 100 100" className={`overflow-visible ${className}`} aria-hidden>
      {/* A thick token: a darker edge, then the face of it. */}
      <path d={OUTLINE[shape]} transform="translate(0 6)" fill={fill} />
      <path d={OUTLINE[shape]} transform="translate(0 6)" className="fill-ink/30" />
      <path d={OUTLINE[shape]} fill={fill} />
      <circle cx="29" cy="58" r="4.5" className="fill-white/45" />
      <circle cx="71" cy="58" r="4.5" className="fill-white/45" />
      {openness ? <Eyelids openness={openness} /> : FACE[mood]}
      {snore && !openness && mood === 'asleep' && <Snore />}
    </svg>
  )
}

function Eyelids({ openness }: { openness: MotionValue<number> }) {
  const ry = useTransform(openness, [0.12, 1], [0.6, 8])
  const open = useTransform(openness, (o) => (o > 0.12 ? 1 : 0))
  const shut = useTransform(openness, (o) => (o > 0.12 ? 0 : 1))
  return (
    <>
      <motion.path d={CLOSED} {...line} style={{ opacity: shut }} />
      <motion.g style={{ opacity: open }}>
        <motion.ellipse cx="38" cy="47" rx="5" ry={ry} className="fill-ink" />
        <motion.ellipse cx="62" cy="47" rx="5" ry={ry} className="fill-ink" />
      </motion.g>
      <path d={SMILE} {...line} />
    </>
  )
}

function Snore() {
  return (
    <g>
      {[0, 1].map((i) => (
        <motion.path
          key={i}
          d={i ? 'M82 14h7l-7 8h7' : 'M80 10h10l-10 11h10'}
          {...line}
          initial={{ opacity: 0, x: 0, y: 0 }}
          animate={{ opacity: [0, 1, 0], x: [0, 10, 18], y: [0, -14, -30] }}
          transition={{ duration: 2.6, repeat: Infinity, delay: i * 1.3, ease: 'easeOut' }}
        />
      ))}
    </g>
  )
}
