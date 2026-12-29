import { motion, useAnimationControls } from 'framer-motion'
import { useState } from 'react'
import type { Color, Look } from '../../shared/look'
import { SealedEnvelope } from '../components/SealedEnvelope'
import { Button, ButtonLink, Page } from '../components/ui'
import { VideoDialog } from '../components/VideoDialog'
import { currentManifestYear } from '../lib/dates'
import { buzz } from '../lib/motion'

export function LandingPage() {
  const year = currentManifestYear()
  const [watching, setWatching] = useState(false)

  return (
    <Page
      tone="pink"
      flush
      aside={
        <ButtonLink to="/vault" variant="text">
          My Vaults
        </ButtonLink>
      }
    >
      <title>Timevault</title>
      <div className="my-auto flex flex-col items-center pt-6 pb-4 text-center sm:pt-2">
        <h1 className="font-display text-[clamp(4rem,min(12.5vw,19dvh),11rem)] leading-[0.84]">
          <Pop delay={0.05}>Dream it.</Pop> <Pop delay={0.2}>Seal it.</Pop>
        </h1>
        <p className="mt-6 max-w-lg text-lg leading-snug font-semibold text-balance sm:mt-9 sm:text-xl">
          Type your manifestations or add photos, alone or with friends. Everything stays shut until the end of {year}.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <ButtonLink to="/new">Create a Vault</ButtonLink>
          <Button variant="white" onClick={() => setWatching(true)}>
            Watch Video
          </Button>
        </div>
      </div>
      <Pile />
      {watching && <VideoDialog onClose={() => setWatching(false)} />}
    </Page>
  )
}

function Pop({ delay, children }: { delay: number; children: string }) {
  return (
    <motion.span
      initial={{ y: 80, scale: 0.7, rotate: -4, opacity: 0 }}
      animate={{ y: 0, scale: 1, rotate: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 280, damping: 15, delay }}
      className="inline-block"
    >
      {children}
    </motion.span>
  )
}

/** Envelopes heaped along the bottom edge. Phones get four in two rows; wider screens a full row of six. */
const PILE: { look: Look; rotate: number; place: string; says?: { text: string; color: Color; place: string } }[] = [
  { look: { color: 'blue', shape: 'heart' }, rotate: -9, place: 'top-10 -left-[16%] sm:top-[24%] sm:-left-[5%]' },
  {
    look: { color: 'butter', shape: 'flower' },
    rotate: 7,
    place: 'top-4 left-[46%] sm:top-[6%] sm:left-[13%]',
    says: { text: '2 international trips', color: 'green', place: '-top-3 right-[36%] sm:-top-5 sm:right-auto sm:left-[4%]' },
  },
  { look: { color: 'blue', shape: 'star' }, rotate: 5, place: 'hidden sm:block sm:top-[8%] sm:left-[58%]' },
  { look: { color: 'tomato', shape: 'burst' }, rotate: -5, place: 'top-36 left-[1%] sm:top-[34%] sm:left-[30%]' },
  {
    look: { color: 'green', shape: 'clover' },
    rotate: 9,
    place: 'hidden sm:block sm:top-[20%] sm:left-[78%]',
    says: { text: 'run a half marathon', color: 'butter', place: '-top-4 left-[0%]' },
  },
  { look: { color: 'lilac', shape: 'pebble' }, rotate: 6, place: 'top-40 left-[52%] sm:top-[44%] sm:left-[52%]' },
]

function Pile() {
  return (
    <div className="relative left-1/2 mt-6 h-72 w-screen shrink-0 -translate-x-1/2 sm:h-[clamp(15rem,36dvh,25rem)]" aria-hidden>
      {PILE.map((item, i) => (
        <PileEnvelope key={i} {...item} index={i} />
      ))}
    </div>
  )
}

/** Poke one and it objects. */
function PileEnvelope({ look, rotate, place, says, index }: (typeof PILE)[number] & { index: number }) {
  const [awake, setAwake] = useState(false)
  const jiggle = useAnimationControls()
  const poke = () => {
    buzz(12)
    setAwake(true)
    void jiggle.start({ y: [0, -26, 0, -8, 0], rotate: [0, -5, 4, 0], transition: { duration: 0.6 } })
  }
  return (
    <motion.div
      initial={{ y: 420, rotate: rotate * 4 }}
      animate={{ y: 0, rotate }}
      transition={{ type: 'spring', stiffness: 150, damping: 15, delay: 0.25 + index * 0.09 }}
      onHoverStart={poke}
      onHoverEnd={() => setAwake(false)}
      onTap={poke}
      className={`absolute w-[15.5rem] sm:w-[27vw] sm:max-w-[29rem] ${place}`}
    >
      <motion.div animate={jiggle}>
        <SealedEnvelope look={look} mood={awake ? 'nope' : 'asleep'} />
        {says && (
          <span
            style={{ background: `var(--color-${says.color})` }}
            className={`absolute rounded-3xl rounded-bl-md border-4 border-white px-4 py-2 font-bold whitespace-nowrap shadow-sticker sm:text-lg ${says.place}`}
          >
            {says.text}
          </span>
        )}
      </motion.div>
    </motion.div>
  )
}
