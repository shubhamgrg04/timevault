/** Response shapes shared by the Pages Functions and the React client. */
import type { Verdict } from './reveal'

export interface Group {
  id: string
  slug: string
  name: string
  reveal_at: string
}

export interface InvitedGroup extends Group {
  /** Whether the calendar invite they already have still fits, and if not, whether a new one went out. */
  calendar: 'same' | 'sent' | 'failed'
}

export interface Envelope {
  id: string
  display_name: string
  image_count: number
  created_at: string
  /** True when the caller's session cookie owns this envelope. */
  is_mine: boolean
  /** `color.shape`, or null if sealed before looks existed. */
  look: string | null
}

export interface GroupWall extends Group {
  envelopes: Envelope[]
}

export interface SealedSubmission {
  id: string
  group_slug: string | null
  reveal_at: string
  image_count: number
  email_sent: boolean
}

/** A manifestation is either a photo or typed words. Both travel and stay sealed the same way. */
export type Kind = 'photo' | 'text'

export interface VaultImage {
  id: string
  kind: Kind
  width: number | null
  height: number | null
  blur_data_url: string
}

export interface VaultCapsule {
  id: string
  look: string | null
  display_name: string
  created_at: string
  group_name: string | null
  group_slug: string | null
  /** How many other people have an envelope in this vault. */
  others: number
  /** UTC ISO for groups; offset-less (viewer-local) for solo capsules. */
  reveal_at: string
  peek_count: number
  first_peeked_at: string | null
  /** Set once the owner has opened it after the reveal date. */
  opened_at: string | null
  images: VaultImage[]
}

export interface Vault {
  email: string
  /** False when the session was only granted by sealing, not by a code sent to that inbox. */
  verified: boolean
  submissions: VaultCapsule[]
}

/** Who this browser is signed in as. The name is the one on their newest envelope. */
export interface Me {
  user: { email: string; name: string | null } | null
}

/** Goes back with the code. Only the browser that asked for a code can use it. */
export interface LoginStart {
  id: string
}

export interface Left {
  /** True when nobody else was in it. */
  vault_deleted: boolean
}

export interface PeekResult {
  peek_count: number
  first_peeked_at: string
  images: { id: string; kind: Kind; view_url: string }[]
}

export interface ApiError {
  error: string
  message: string
}

export interface RevealImage {
  id: string
  kind: Kind
  width: number | null
  height: number | null
  verdict: Verdict | null
  /** Five-minute signed URL. Null unless the viewer sealed something in this group. */
  view_url: string | null
}

export interface RevealEnvelope {
  id: string
  display_name: string
  created_at: string
  is_mine: boolean
  /** Where the viewer's request to open this one stands. Null if they haven't asked. */
  request: RequestStatus | null
  /** `color.shape`, or null if sealed before looks existed. */
  look: string | null
  image_count: number
  opened_at: string | null
  /** Empty until the owner opens it. */
  images: RevealImage[]
}

export type RequestStatus = 'pending' | 'approved' | 'declined'

/** What the owner sees when they follow the link in a request email. */
export interface OpenRequest {
  status: RequestStatus
  asker: string
  envelope_id: string
  look: string | null
  group_name: string
  group_slug: string
  opened_at: string | null
  image_count: number
}

export interface GroupReveal {
  is_member: boolean
  envelopes: RevealEnvelope[]
}

export interface OpenedSubmission {
  opened_at: string
  /** Null when someone else opened it with the owner's permission: peeks stay private. */
  peek_count: number | null
  images: RevealImage[]
}
