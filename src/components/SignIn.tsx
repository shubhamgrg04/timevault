import { useRef, useState, type FormEvent } from 'react'
import { isValidEmail } from '../../shared/limits'
import { login, requestCode } from '../lib/api'
import { refreshMe } from '../lib/me'
import { useCode } from '../lib/useCode'
import { CodeBoxes } from './CodeBoxes'
import { Button, ErrorNote, Field, type Variant } from './ui'

/** Proves an inbox with an emailed code. Asks which inbox unless `email` already says. */
export function SignIn({
  email: fixed,
  variant,
  nothingHere,
  onSignedIn,
}: {
  email?: string
  variant?: Variant
  /** Said if this is still on screen a while after signing in, because that email doesn't open what it's guarding. */
  nothingHere?: string
  onSignedIn: () => void
}) {
  const [typed, setTyped] = useState('')
  const [id, setId] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const email = fixed ?? typed.trim()

  const send = async () => {
    setError(null)
    if (!isValidEmail(email)) return setError('Enter a valid email address.')
    setSending(true)
    try {
      setId((await requestCode(email)).id)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSending(false)
    }
  }

  if (id) {
    const done = () => {
      onSignedIn()
      if (!nothingHere) return
      setTimeout(() => {
        setId(null)
        setError(nothingHere)
      }, 3000)
    }
    return <EnterCode email={email} sure={!!fixed} firstId={id} onSignedIn={done} onBack={fixed ? undefined : () => setId(null)} />
  }
  if (fixed) {
    return (
      <>
        <Button variant={variant} onClick={() => void send()} disabled={sending}>
          Email me a code
        </Button>
        {error && <ErrorNote>{error}</ErrorNote>}
      </>
    )
  }
  return (
    <form
      noValidate
      onSubmit={(e: FormEvent) => {
        e.preventDefault()
        void send()
      }}
      className="space-y-6"
    >
      <Field
        label="Email"
        type="email"
        autoComplete="email"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        hint="The one you used when you sealed."
      />
      {error && <ErrorNote>{error}</ErrorNote>}
      <Button type="submit" className="w-full" disabled={sending}>
        Email me a code
      </Button>
    </form>
  )
}

function EnterCode({ email, sure, firstId, onSignedIn, onBack }: { email: string; sure: boolean; firstId: string; onSignedIn: () => void; onBack?: () => void }) {
  // Each code only works with the id that came back when it was sent.
  const id = useRef(firstId)
  const entry = useCode({
    length: 6,
    check: (code) => login(id.current, code),
    resend: async () => {
      id.current = (await requestCode(email)).id
    },
    onRight: () => {
      void refreshMe()
      onSignedIn()
    },
  })
  const right = entry.state === 'right'
  return (
    <div>
      <p className="font-display text-4xl leading-none">{right ? "You're in" : 'Check your inbox'}</p>
      <p className="mt-3 mb-6 leading-relaxed wrap-anywhere">
        {right ? 'Opening up now.' : `${sure ? `We emailed 6 digits to ${email}.` : `If ${email} has sealed anything, 6 digits are on their way.`} They work for 10 minutes.`}
      </p>
      <CodeBoxes entry={entry} autoComplete="one-time-code">
        {onBack && (
          <Button variant="text" onClick={onBack}>
            Try another email
          </Button>
        )}
      </CodeBoxes>
    </div>
  )
}
