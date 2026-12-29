import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { PeekResult, VaultCapsule } from '../../shared/api'
import { BACKDROP, lookFor } from '../../shared/look'
import { fetchContent, peek } from '../lib/api'
import { longDate, plural, shortDate, yearOf } from '../lib/dates'
import { PEEK_HOLD_MS } from '../lib/motion'
import { useHold } from '../lib/useHold'
import { BlurredCard } from './BlurredCard'
import { InviteDialog } from './InviteDialog'
import { LeaveVault } from './LeaveVault'
import { Lightbox } from './Lightbox'
import { Pager } from './Pager'
import { RevealedCapsule } from './RevealedCapsule'
import { Sticker } from './Sticker'
import { Button, ErrorNote } from './ui'

export function VaultCapsuleCard({ capsule, onLeft }: { capsule: VaultCapsule; onLeft: () => void }) {
  const [peeks, setPeeks] = useState({ count: capsule.peek_count, first: capsule.first_peeked_at })
  const [full, setFull] = useState<Record<string, string> | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** A counted peek whose pictures failed to load, kept so retrying doesn't cost another. */
  const [owed, setOwed] = useState<PeekResult['images'] | null>(null)
  const [index, setIndex] = useState(0)
  const [viewing, setViewing] = useState(false)
  const [inviting, setInviting] = useState(false)
  const urls = useRef<string[]>([])

  const forget = useCallback(() => {
    urls.current.forEach((url) => URL.revokeObjectURL(url))
    urls.current = []
  }, [])
  useEffect(() => forget, [forget])

  const load = async (images: PeekResult['images']) => {
    const settled = await Promise.allSettled(images.map(async (i) => [i.id, await fetchContent(i)] as const))
    const loaded = settled.filter((s) => s.status === 'fulfilled').map((s) => s.value)
    urls.current.push(...loaded.map(([, content]) => content))
    if (loaded.length < images.length) {
      forget()
      setOwed(images)
      throw new Error("Your peek was counted, but nothing loaded.")
    }
    setOwed(null)
    setFull(Object.fromEntries(loaded))
  }

  const run = async (action: () => Promise<void>) => {
    setLoading(true)
    setError(null)
    try {
      await action()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
      hold.reset()
    }
  }

  const hold = useHold(PEEK_HOLD_MS, () =>
    void run(async () => {
      const result = await peek(capsule.id)
      setPeeks({ count: result.peek_count, first: result.first_peeked_at })
      await load(result.images)
    }),
  )

  const reseal = () => {
    setViewing(false)
    setFull(null)
    // Let the re-blur finish before its source disappears.
    const stale = urls.current
    urls.current = []
    setTimeout(() => stale.forEach((url) => URL.revokeObjectURL(url)), 600)
  }

  const image = capsule.images[index]
  const content = (image && full?.[image.id]) ?? null
  const revealed = new Date(capsule.reveal_at).getTime() <= Date.now()
  const look = lookFor(capsule.id, capsule.look)
  const title = capsule.group_name ?? `Your ${yearOf(capsule.reveal_at)} Vault`

  return (
    <article
      style={{ background: `var(--color-${BACKDROP[look.color]})` }}
      className="min-w-0 rounded-[2.25rem] p-5 pb-7 sm:p-8"
      aria-label={title}
    >
      <div className="flex flex-wrap-reverse items-end justify-between gap-x-4 gap-y-3">
        <div className="max-w-full min-w-0">
          <h2 className="font-display text-4xl leading-none wrap-anywhere">
            {capsule.group_slug ? (
              <Link to={`/g/${capsule.group_slug}`} className="hover:underline hover:decoration-3 hover:underline-offset-4">
                {title}
              </Link>
            ) : (
              title
            )}
          </h2>
        </div>
        <PeekBadge {...peeks} />
      </div>
      <p className="mt-2 font-semibold">
        {plural(capsule.images.length, 'manifestation')}, sealed {shortDate(capsule.created_at)}. Opens {longDate(capsule.reveal_at)}.
      </p>

      <div className="flex flex-wrap gap-x-6">
        {!capsule.group_slug && !revealed && (
          <Button variant="text" onClick={() => setInviting(true)}>
            Invite Friends
          </Button>
        )}
        <LeaveVault envelope={{ id: capsule.id, look: capsule.look, image_count: capsule.images.length }} vault={capsule.group_name} others={capsule.others} onLeft={onLeft} />
      </div>
      {inviting && <InviteDialog sealed={capsule} onClose={() => setInviting(false)} />}

      {revealed ? (
        <RevealedCapsule capsule={capsule} />
      ) : (
        <>
      {image && (
        <div className="mt-6">
          <BlurredCard
            key={image.id}
            image={image}
            look={look}
            content={content}
            hold={hold}
            loading={loading}
            onOpen={() => setViewing(true)}
          />
        </div>
      )}

      <div className="mt-4 flex min-h-12 items-center justify-center gap-4">
        {capsule.images.length > 1 && <Pager index={index} count={capsule.images.length} onChange={setIndex} />}
        {full && (
          <Button variant="white" onClick={reseal}>
            Re-Seal
          </Button>
        )}
      </div>

      {error && (
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <ErrorNote>{error}</ErrorNote>
          {owed && (
            <Button variant="white" disabled={loading} onClick={() => void run(() => load(owed))}>
              Load again
            </Button>
          )}
        </div>
      )}

      {viewing && image && content && <Lightbox kind={image.kind} content={content} onClose={() => setViewing(false)} />}
        </>
      )}
    </article>
  )
}

function PeekBadge({ count, first }: { count: number; first: string | null }) {
  return (
    <div className="flex shrink-0 items-center gap-2 text-sm font-semibold" role="status">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={count}
          initial={{ scale: 2.2, rotate: 20, opacity: 0 }}
          animate={{ scale: 1, rotate: -3, opacity: 1 }}
          exit={{ y: 40, rotate: 30, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 480, damping: 18 }}
        >
          <Sticker color={count ? 'lilac' : 'green'}>{count ? `Peeked ${count}×` : '0 Peeks — Intact'}</Sticker>
        </motion.div>
      </AnimatePresence>
      {first && <p>First cracked {shortDate(first)}</p>}
    </div>
  )
}
