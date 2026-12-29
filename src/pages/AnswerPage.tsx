import { motion } from 'framer-motion'
import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import type { OpenRequest } from '../../shared/api'
import { BACKDROP, lookFor } from '../../shared/look'
import { Loading } from '../components/Loading'
import { SealedEnvelope } from '../components/SealedEnvelope'
import { Button, ButtonLink, ErrorNote, Page } from '../components/ui'
import { answerRequest, ApiFailure, getRequest } from '../lib/api'
import { NotFoundPage } from './NotFoundPage'

/** Where "Say no" in a request email lands. Works without signing in, and can only refuse: a yes is the code. */
export function AnswerPage() {
  const [params] = useSearchParams()
  const id = params.get('r') ?? ''
  const key = params.get('k') ?? ''
  const [ask, setAsk] = useState<OpenRequest | null>(null)
  const [missing, setMissing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setError(null)
    try {
      setAsk(await getRequest(id, key))
    } catch (e) {
      if (e instanceof ApiFailure && e.status === 404) setMissing(true)
      else setError((e as Error).message)
    }
  }, [id, key])
  useEffect(() => void load(), [load])

  const answer = async (decline: boolean) => {
    setSaving(true)
    setError(null)
    try {
      setAsk(await answerRequest(id, key, decline))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  if (missing) return <NotFoundPage message="This link doesn't work." />
  if (!ask) {
    return (
      <Page>
        <title>Your envelope · Timevault</title>
        {error ? (
          <div className="space-y-5">
            <ErrorNote>{error}</ErrorNote>
            <Button onClick={() => void load()}>Try again</Button>
          </div>
        ) : (
          <Loading>Finding your envelope</Loading>
        )}
      </Page>
    )
  }

  const look = lookFor(ask.envelope_id, ask.look)
  const { asker, status } = ask
  const open = !!ask.opened_at
  const [heading, body] =
    status === 'approved'
      ? open
        ? ['Your envelope is open.', `${asker} can still mark how your manifestations turned out. You can change any mark yourself.`]
        : [`${asker} can open it now.`, 'They entered your code. Until they open the envelope, you can still take that back.']
      : open
        ? ['Your envelope is already open.', `There's nothing left to ask. Everyone who sealed in ${ask.group_name} can see inside.`]
        : status === 'declined'
          ? ['It stays sealed.', `${asker} can't ask again unless you let them. You can still open it yourself.`]
          : [`${asker} wants to open your envelope`, 'To say yes, give them the 4-digit code from your latest email. Or say no here, and they can’t ask again.']

  return (
    <Page tone={BACKDROP[look.color]}>
      <title>Your envelope · Timevault</title>
      <div className="m-auto flex w-full max-w-2xl flex-col items-center text-center">
        <motion.div
          initial={{ y: -300, rotate: -12 }}
          animate={{ y: 0, rotate: status === 'approved' ? [0, -5, 5, -3, 0] : -2 }}
          transition={{ type: 'spring', stiffness: 150, damping: 14, rotate: { duration: 0.6 } }}
          className="w-full max-w-72"
        >
          <SealedEnvelope look={look} mood={status === 'approved' || open ? 'happy' : status === 'declined' ? 'asleep' : 'peeking'} />
        </motion.div>
        <div role="status">
          <h1 className="mt-10 font-display text-5xl leading-[0.95] wrap-anywhere sm:text-7xl">{heading}</h1>
          <p className="mx-auto mt-5 max-w-lg text-lg leading-relaxed text-balance">{body}</p>
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {!open && status === 'pending' && (
            <Button className="min-h-16 px-9 text-xl" disabled={saving} onClick={() => void answer(true)}>
              Say No
            </Button>
          )}
          {!open && status === 'declined' && (
            <Button variant="white" disabled={saving} onClick={() => void answer(false)}>
              Let Them Ask Again
            </Button>
          )}
          {(open || status === 'approved') && (
            <ButtonLink to={`/g/${ask.group_slug}`}>See the Reveal</ButtonLink>
          )}
        </div>
        {status === 'approved' && (
          <Button variant="text" className="mt-4" disabled={saving} onClick={() => void answer(true)}>
            Take back my yes
          </Button>
        )}
        {error && (
          <div className="mt-5">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
      </div>
    </Page>
  )
}
