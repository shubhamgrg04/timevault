import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import type { Vault } from '../../shared/api'
import { Loading } from '../components/Loading'
import { Seal } from '../components/Seal'
import { SignIn } from '../components/SignIn'
import { Button, ButtonLink, ErrorNote, Page } from '../components/ui'
import { VaultCapsuleCard } from '../components/VaultCapsuleCard'
import { ApiFailure, getVault } from '../lib/api'
import { refreshMe, signOut } from '../lib/me'

export function VaultPage() {
  const [params] = useSearchParams()
  const [vault, setVault] = useState<Vault | 'locked' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setError(null)
    try {
      setVault(await getVault())
    } catch (e) {
      if (e instanceof ApiFailure && e.status === 401) setVault('locked')
      else setError((e as Error).message)
    }
  }, [])
  useEffect(() => void load(), [load])

  const leave = () => signOut().catch((e: Error) => setError(e.message))

  const onLeft = (id: string) => {
    setVault((v) => (v && v !== 'locked' ? { ...v, submissions: v.submissions.filter((s) => s.id !== id) } : v))
    // The badge takes its initials from the newest envelope.
    void refreshMe()
  }

  const expired = params.get('link') === 'expired'

  if (!vault) {
    return (
      <Page>
        <title>Vaults · Timevault</title>
        {error ? (
          <div className="space-y-5">
            <ErrorNote>{error}</ErrorNote>
            <Button onClick={() => void load()}>Try again</Button>
          </div>
        ) : (
          <Loading>Unlocking</Loading>
        )}
      </Page>
    )
  }

  if (vault === 'locked') {
    return (
      <Page tone="lilac">
        <title>Vaults · Timevault</title>
        <div className="m-auto w-full max-w-md">
          <Seal shape="clover" color="tomato" mood={expired ? 'oops' : 'peeking'} className="mb-8 w-28 -rotate-6" />
          <h1 className="font-display text-6xl leading-[0.92] sm:text-7xl">Open your vaults</h1>
          <p className="mt-5 mb-8 text-lg leading-relaxed">
            {expired
              ? 'That link has expired. Sign in with a code instead.'
              : 'No password. We email you a code that lets you in.'}
          </p>
          <SignIn onSignedIn={() => void load()} />
        </div>
      </Page>
    )
  }

  return (
    <Page
      tone="lilac"
      hero={
        <>
          <h1 className="pt-4 font-display text-6xl leading-[0.9] sm:pt-6 sm:text-8xl">Your vaults</h1>
          <p className="mt-4 text-lg font-bold break-all">{vault.email}</p>
          {!vault.verified && (
            <div className="mt-5 max-w-xl">
              <p className="leading-relaxed">
                You're seeing what you sealed on this device. To see everything under this email, confirm it's yours.
              </p>
              <SignIn email={vault.email} variant="text" onSignedIn={() => void load()} />
            </div>
          )}
        </>
      }
      aside={
        <Button variant="text" onClick={() => void leave()}>
          Log Out
        </Button>
      }
    >
      <title>Vaults · Timevault</title>
      {error && (
        <div className="mb-8">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      {vault.submissions.length ? (
        <div className={vault.submissions.length > 1 ? 'grid items-start gap-6 lg:grid-cols-2' : 'mx-auto max-w-2xl'}>
          {vault.submissions.map((capsule) => (
            <VaultCapsuleCard key={capsule.id} capsule={capsule} onLeft={() => onLeft(capsule.id)} />
          ))}
        </div>
      ) : (
        <div>
          <p className="font-display text-4xl leading-none">Nothing sealed yet.</p>
          <ButtonLink to="/new" className="mt-6">
            Create a Vault
          </ButtonLink>
        </div>
      )}
    </Page>
  )
}
