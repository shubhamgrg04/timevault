import { useEffect, useRef, useState, type DragEvent, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import type { SealedSubmission } from '../../shared/api'
import { BACKDROP, COLORS, SHAPES, type Look } from '../../shared/look'
import { ALLOWED_MIME, isValidEmail, MAX_DISPLAY_NAME, MAX_IMAGES, MAX_TOTAL_BYTES } from '../../shared/limits'
import { ApiFailure, sealSubmission } from '../lib/api'
import { plural } from '../lib/dates'
import { prepareNote, preparePhoto, rejectReason, type Item } from '../lib/items'
import { refreshMe, useMe } from '../lib/me'
import { ItemGrid } from './ItemGrid'
import { LookPicker } from './LookPicker'
import { SignIn } from './SignIn'
import { SealCeremony } from './SealCeremony'
import { Button, ErrorNote, Field } from './ui'
import { Writer } from './Writer'

const any = <T,>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]!
const randomLook = (): Look => ({ color: any(COLORS), shape: any(SHAPES) })

/** Type manifestations or add photos of them, sign the envelope, and run the Fold & Seal ceremony. Shared by groups and solo. */
export function SealFlow({
  groupSlug,
  onSealed,
  onBusyChange,
  onCeremony,
  beforeStarting,
}: {
  groupSlug?: string
  onSealed: (result: SealedSubmission, look: Look) => void
  /** True from the moment an upload starts until it settles. */
  onBusyChange?: (busy: boolean) => void
  /** The color to fill the room with while the ceremony runs, then null. */
  onCeremony?: (backdrop: string | null) => void
  /** Shown only while there's nothing to lose by leaving. */
  beforeStarting?: ReactNode
}) {
  const navigate = useNavigate()
  const [stage, setStage] = useState<'compose' | 'ceremony' | 'duplicate'>('compose')
  const [items, setItems] = useState<Item[]>([])
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(0)
  const [notes, setNotes] = useState<string[]>([])
  const me = useMe()
  // Null until typed in, so whoever is signed in fills these whenever that's known, and never over their edits.
  const [typedName, setName] = useState<string | null>(null)
  const [typedEmail, setEmail] = useState<string | null>(null)
  const name = typedName ?? me?.name ?? ''
  const email = typedEmail ?? me?.email ?? ''
  const [look, setLook] = useState<Look>(randomLook)
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const writer = useRef<HTMLTextAreaElement>(null)
  const urls = useRef(new Set<string>())

  useEffect(() => {
    const created = urls.current
    return () => created.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  useEffect(() => onCeremony?.(stage === 'ceremony' ? `var(--color-${BACKDROP[look.color]})` : null), [stage, look, onCeremony])

  const free = MAX_IMAGES - items.length - loading

  const addFiles = async (files: File[]) => {
    const problems = files.map(rejectReason).filter((r) => r !== null)
    const good = files.filter((f) => !rejectReason(f))
    if (good.length > free) problems.push(`An envelope holds ${MAX_IMAGES}, so the extras were left out.`)
    const accepted = good.slice(0, Math.max(0, free))
    setNotes(problems)
    setLoading((n) => n + accepted.length)
    // One at a time: decoding several full-size photos at once can exhaust a phone's memory.
    for (const file of accepted) {
      try {
        const item = await preparePhoto(file)
        urls.current.add(item.content)
        setItems((all) => [...all, item])
      } catch {
        setNotes((n) => [...n, `${file.name} couldn't be read as an image.`])
      } finally {
        setLoading((n) => n - 1)
      }
    }
  }

  const remove = (id: string) => {
    setNotes([])
    setItems((all) => all.filter((item) => item.id !== id))
  }

  /** Everything so far plus what's on the card, or null (and a note saying why) if that's one too many. */
  const withDraft = () => {
    const text = draft.replace(/\s+/g, ' ').trim()
    if (!text) return items
    if (free > 0) return [...items, prepareNote(text)]
    setNotes([`An envelope holds ${MAX_IMAGES}. Take one out to make room.`])
    return null
  }

  const addDraft = () => {
    const all = draft.trim() && withDraft()
    if (!all) return
    setNotes([])
    setItems(all)
    setDraft('')
    writer.current?.focus()
  }

  /** Back onto the card to be changed. Anything half-written there is kept first. */
  const edit = (item: Item) => {
    const all = withDraft()
    if (!all) return
    setItems(all.filter((other) => other.id !== item.id))
    setDraft(item.content)
    writer.current?.focus()
  }

  const onReady = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setNotes(['Add the name to write on your envelope.'])
    if (!isValidEmail(email.trim())) return setNotes(['Enter a valid email address.'])
    // Whatever is still on the card counts, even if they never pressed Add.
    const all = withDraft()
    if (!all) return
    const mb = all.reduce((sum, item) => sum + item.file.size, 0) / 1024 / 1024
    const most = MAX_TOTAL_BYTES / 1024 / 1024
    if (mb > most) return setNotes([`These add up to ${Math.ceil(mb)} MB, and an envelope holds ${most} MB. Take a few out.`])
    setNotes([])
    setItems(all)
    setDraft('')
    setStage('ceremony')
  }

  const seal = async () => {
    onBusyChange?.(true)
    try {
      const result = await sealSubmission({ groupSlug, displayName: name.trim(), email: email.trim(), items, look })
      // Sealing signs you in as whoever just sealed.
      void refreshMe()
      return () => onSealed(result, look)
    } catch (e) {
      if (e instanceof ApiFailure && e.code === 'already_sealed') return () => setStage('duplicate')
      throw e
    } finally {
      onBusyChange?.(false)
    }
  }

  const drop = {
    onDragOver: (e: DragEvent) => {
      e.preventDefault()
      setDragging(true)
    },
    onDragLeave: () => setDragging(false),
    onDrop: (e: DragEvent) => {
      e.preventDefault()
      setDragging(false)
      void addFiles([...e.dataTransfer.files])
    },
  }

  if (stage === 'ceremony') {
    return <SealCeremony items={items} look={look} onSeal={seal} onBack={() => setStage('compose')} />
  }

  if (stage === 'duplicate') {
    return (
      <div className="mx-auto max-w-sm py-10">
        <h2 className="font-display text-5xl leading-none">You already sealed one here</h2>
        <p className="mt-4 leading-relaxed">
          {email.trim()} has an envelope in this vault, and each person gets one. We can email you a code to open it
          instead.
        </p>
        <div className="mt-8 flex flex-col items-start gap-2">
          <SignIn email={email.trim()} onSignedIn={() => navigate('/vault')} />
          <Button variant="text" onClick={() => setStage('compose')}>
            Use a different email
          </Button>
        </div>
      </div>
    )
  }

  const empty = items.length === 0
  // Next in the palette each time, so the card is never the color of the one just added.
  const color = COLORS[(COLORS.indexOf('butter') + items.length) % COLORS.length]!
  return (
    <form onSubmit={onReady} noValidate className="mx-auto w-full max-w-md" {...drop}>
      <input
        ref={input}
        type="file"
        multiple
        accept={ALLOWED_MIME.join(',')}
        className="sr-only"
        aria-label="Choose photos"
        tabIndex={-1}
        onChange={(e) => {
          void addFiles([...(e.target.files ?? [])])
          e.target.value = ''
        }}
      />

      {(free > 0 || draft) && (
        <>
          <Writer color={color} value={draft} field={writer} onChange={setDraft} onAdd={addDraft} />
          <button
            type="button"
            onClick={() => input.current?.click()}
            className={`group mt-3 flex min-h-20 w-full items-center justify-center gap-6 rounded-[1.75rem] px-6 py-4 transition-transform active:scale-[0.98] ${dragging ? 'scale-[1.03] bg-green' : 'bg-ink/8'}`}
          >
            <span className="flex shrink-0" aria-hidden>
              {(['pink', 'blue', 'butter'] as const).map((tint, i) => (
                <span
                  key={tint}
                  style={{ rotate: `${[-12, 3, 14][i]}deg` }}
                  className="-mx-1.5 block h-13 w-10 rounded-lg bg-white p-1 shadow-print transition-transform duration-300 group-hover:-translate-y-1.5"
                >
                  <span style={{ background: `var(--color-${tint})` }} className="block h-8 rounded-[5px]" />
                </span>
              ))}
            </span>
            <span className="text-left">
              <span className="block text-lg font-bold">{loading > 0 ? `Adding ${loading}` : 'Or add photos'}</span>
              {empty && <span className="block text-sm font-semibold text-ink/70">A note, a vision board</span>}
            </span>
          </button>
        </>
      )}

      {empty && !draft && !loading && beforeStarting && <div className="mt-6 text-center">{beforeStarting}</div>}

      {!empty && (
        <div className="mt-5">
          <ItemGrid items={items} onEdit={edit} onRemove={remove} />
          <p role="status" className="mt-4 text-center font-bold">
            {plural(items.length, 'manifestation')}
          </p>
        </div>
      )}

      {!empty && (
        <div className="mt-8 space-y-7">
          <Field
            label="Name on the envelope"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={MAX_DISPLAY_NAME}
            autoComplete="given-name"
            hint={groupSlug ? 'Everyone in the group sees this.' : undefined}
          />
          <Field
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            hint="Private. For signing in and your calendar invite."
          />
          <LookPicker look={look} name={name.trim()} onChange={setLook} />
        </div>
      )}

      {notes.length > 0 && (
        <div className="mt-6 space-y-2">
          {notes.map((note, i) => (
            <ErrorNote key={i}>{note}</ErrorNote>
          ))}
        </div>
      )}

      {!empty && (
        <>
          <Button type="submit" className="mt-8 w-full" disabled={loading > 0}>
            Ready to Seal
          </Button>
          {groupSlug && (
            <p className="mt-4 text-center text-sm text-ink/70">
              On reveal day you choose when to open it. The group sees inside only after you do.
            </p>
          )}
        </>
      )}
    </form>
  )
}
