import { motion } from 'framer-motion'
import { useState } from 'react'
import type { SealedSubmission } from '../../shared/api'
import { BACKDROP, type Look } from '../../shared/look'
import { InviteDialog } from '../components/InviteDialog'
import { SealedEnvelope } from '../components/SealedEnvelope'
import { SealedNote } from '../components/SealedNote'
import { SealFlow } from '../components/SealFlow'
import { Button, ButtonLink, Page } from '../components/ui'
import { longDate } from '../lib/dates'

const aside = (
  <ButtonLink to="/vault" variant="text">
    My Vaults
  </ButtonLink>
)

export function NewVaultPage() {
  const [sealed, setSealed] = useState<{ result: SealedSubmission; look: Look } | null>(null)
  const [inviting, setInviting] = useState(false)
  const [backdrop, setBackdrop] = useState<string | null>(null)

  if (sealed) {
    return (
      <Page tone={BACKDROP[sealed.look.color]} aside={aside}>
        <title>Sealed · Timevault</title>
        <div className="m-auto flex w-full max-w-2xl flex-col items-center pt-6 text-center">
          <motion.div
            initial={{ y: -300, scale: 1.3, rotate: 16 }}
            animate={{ y: 0, scale: 1, rotate: -4 }}
            transition={{ type: 'spring', stiffness: 170, damping: 13 }}
            className="w-full max-w-sm"
          >
            <SealedEnvelope look={sealed.look} />
          </motion.div>
          <h1 className="mt-12 font-display text-6xl leading-[0.92] sm:text-7xl">Sealed until {longDate(sealed.result.reveal_at)}</h1>
          <SealedNote emailSent={sealed.result.email_sent} />
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button onClick={() => setInviting(true)}>Invite Friends</Button>
            <ButtonLink to="/vault" variant="white">
              Keep It to Myself
            </ButtonLink>
          </div>
        </div>
        {inviting && <InviteDialog sealed={sealed.result} onClose={() => setInviting(false)} />}
      </Page>
    )
  }
  return (
    <Page
      tone="green"
      background={backdrop ?? undefined}
      aside={aside}
      hero={backdrop ? undefined : <h1 className="pt-2 text-center font-display text-6xl leading-[0.9] sm:text-8xl">Fill your vault</h1>}
    >
      <title>New vault · Timevault</title>
      <SealFlow
        onCeremony={setBackdrop}
        onSealed={(result, look) => setSealed({ result, look })}
        beforeStarting={
          <Button variant="text" onClick={() => setInviting(true)}>
            Invite friends first
          </Button>
        }
      />
      {inviting && <InviteDialog onClose={() => setInviting(false)} />}
    </Page>
  )
}
