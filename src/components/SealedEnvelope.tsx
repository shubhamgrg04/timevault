import { SEAL_COLOR, type Look } from '../../shared/look'
import { ClosedEnvelope, EnvelopeFrame } from './Envelope'
import { Seal, type Mood } from './Seal'

/** A shut envelope with its guard on duty, and optionally who it belongs to. */
export function SealedEnvelope({
  look,
  mood = 'asleep',
  snore = true,
  name,
  note,
  className,
}: {
  look: Look
  mood?: Mood
  snore?: boolean
  name?: string
  note?: string
  className?: string
}) {
  return (
    <EnvelopeFrame look={look} className={className}>
      <ClosedEnvelope />
      <Seal
        shape={look.shape}
        color={SEAL_COLOR[look.color]}
        mood={mood}
        snore={snore}
        className={`absolute left-1/2 w-[29%] -translate-x-1/2 -translate-y-1/2 ${name ? 'top-[46%]' : 'top-[56%]'}`}
      />
      {name && (
        <span className="absolute inset-x-[7%] bottom-[6%] block text-center">
          <span className="block truncate font-display text-[1.7rem] leading-tight">{name}</span>
          {note && <span className="block truncate text-sm font-semibold">{note}</span>}
        </span>
      )}
    </EnvelopeFrame>
  )
}
