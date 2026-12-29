import { useEffect, useState } from 'react'
import type { OpenedSubmission, VaultCapsule } from '../../shared/api'
import { lookFor } from '../../shared/look'
import { openSubmission } from '../lib/api'
import { yearOf } from '../lib/dates'
import { isJudged } from '../lib/verdicts'
import { EnvelopeViewer } from './EnvelopeViewer'
import { OpenedEnvelope } from './OpenedEnvelope'
import { OpeningCeremony } from './OpeningCeremony'
import { SealedEnvelope } from './SealedEnvelope'
import { Button, ButtonLink, ErrorNote } from './ui'

/** A vault capsule once its date has come: no more peeking, just opening. */
export function RevealedCapsule({ capsule }: { capsule: VaultCapsule }) {
  const [isOpen, setIsOpen] = useState(!!capsule.opened_at)
  /** Fixed when the ceremony starts, so waking the seal mid-ceremony doesn't restart it. */
  const [resume, setResume] = useState(false)
  const [opened, setOpened] = useState<OpenedSubmission | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [ceremony, setCeremony] = useState(false)
  const [viewing, setViewing] = useState(false)
  const [version, setVersion] = useState(0)
  const look = lookFor(capsule.id, capsule.look)
  const solo = !capsule.group_slug

  useEffect(() => {
    if (!solo || !isOpen) return
    let live = true
    openSubmission(capsule.id).then(
      (o) => live && (setOpened(o), setError(null)),
      (e: Error) => live && setError(e.message),
    )
    return () => {
      live = false
    }
  }, [solo, isOpen, capsule.id, version])

  const envelope = opened && {
    id: capsule.id,
    look: capsule.look,
    display_name: capsule.display_name,
    can_mark: true,
    image_count: capsule.images.length,
    opened_at: opened.opened_at,
    images: opened.images,
  }
  const reload = () => setVersion((v) => v + 1)
  const start = () => {
    setResume(isOpen)
    setCeremony(true)
  }

  return (
    <div className="mx-auto mt-6 flex max-w-sm flex-col items-center gap-6">
      {envelope ? (
        <OpenedEnvelope envelope={envelope} live={false} onView={() => setViewing(true)} />
      ) : (
        <SealedEnvelope look={look} mood={isOpen ? 'happy' : 'awake'} />
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
      {!solo ? (
        <ButtonLink to={`/g/${capsule.group_slug}`}>{isOpen ? 'Back to the Reveal' : 'Open It With the Group'}</ButtonLink>
      ) : !isOpen ? (
        <Button onClick={start}>Open Your Envelope</Button>
      ) : (
        envelope && !isJudged(envelope) && <Button onClick={start}>Finish Marking</Button>
      )}
      {ceremony && (
        <OpeningCeremony
          submissionId={capsule.id}
          look={look}
          year={yearOf(capsule.reveal_at)}
          groupName={null}
          alreadyOpen={resume}
          onChange={() => setIsOpen(true)}
          onClose={() => {
            setCeremony(false)
            reload()
          }}
        />
      )}
      {viewing && envelope && <EnvelopeViewer envelope={envelope} onClose={() => setViewing(false)} onChange={reload} />}
    </div>
  )
}
