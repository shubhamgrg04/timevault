import type {
  ApiError,
  Group,
  GroupReveal,
  GroupWall,
  InvitedGroup,
  Kind,
  Left,
  LoginStart,
  Me,
  OpenedSubmission,
  OpenRequest,
  PeekResult,
  RequestStatus,
  SealedSubmission,
  Vault,
} from '../../shared/api'
import { formatLook, type Look } from '../../shared/look'
import type { Verdict } from '../../shared/reveal'
import type { Item } from './items'

export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, init)
  } catch {
    throw new ApiFailure(0, 'offline', "Couldn't reach Timevault. Check your connection and try again.")
  }
  const body = (await res.json().catch(() => null)) as T | ApiError | null
  if (!res.ok || !body) {
    const err = body as ApiError | null
    throw new ApiFailure(res.status, err?.error ?? 'unknown', err?.message ?? 'Something went wrong. Try again.')
  }
  return body as T
}

const post = <T>(path: string, body?: unknown) =>
  request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  })

export const createGroup = (name: string, reveal_at: string) => post<Group>('/api/groups', { name, reveal_at })
/** Let friends into a vault that has been yours alone. */
export const inviteFriends = (submissionId: string, name: string, reveal_at: string) =>
  post<InvitedGroup>(`/api/submissions/${submissionId}/invite`, { name, reveal_at, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone })
export const getGroup = (slug: string) => request<GroupWall>(`/api/groups/${encodeURIComponent(slug)}`)
/** Email a sign-in code. Send the id back with it. */
export const requestCode = (email: string) => post<LoginStart>('/api/auth/code', { email })
export const login = (id: string, code: string) => post<{ ok: true }>('/api/auth/login', { id, code })
export const logout = () => post<{ ok: true }>('/api/auth/logout')
export const getMe = () => request<Me>('/api/me')
export const getVault = () => request<Vault>('/api/vault')
export const getReveal = (slug: string) => request<GroupReveal>(`/api/groups/${encodeURIComponent(slug)}/reveal`)
export const openSubmission = (id: string) => post<OpenedSubmission>(`/api/submissions/${id}/open`)
/** Email the owner of a sealed envelope a code that would let us open it. */
export const askToOpen = (id: string) => post<{ status: RequestStatus }>(`/api/submissions/${id}/ask`)
export const unlock = (id: string, code: string) => post<{ status: RequestStatus }>(`/api/submissions/${id}/unlock`, { code })
const requestPath = (id: string) => `/api/requests/${encodeURIComponent(id)}`
export const getRequest = (id: string, key: string) => request<OpenRequest>(`${requestPath(id)}?k=${encodeURIComponent(key)}`)
export const answerRequest = (id: string, key: string, decline: boolean) => post<OpenRequest>(requestPath(id), { key, decline })
export const saveVerdict = (imageId: string, verdict: Verdict) =>
  post<{ verdict: Verdict }>(`/api/images/${imageId}/verdict`, { verdict })
/** Deletes the envelope and everything in it. */
export const leaveVault = (submissionId: string) => request<Left>(`/api/submissions/${submissionId}`, { method: 'DELETE' })
export const peek = (id: string) => post<PeekResult>(`/api/submissions/${id}/peek`)

export function sealSubmission(input: { groupSlug?: string; displayName: string; email: string; items: Item[]; look: Look }) {
  const form = new FormData()
  if (input.groupSlug) form.set('group_slug', input.groupSlug)
  form.set('display_name', input.displayName)
  form.set('email', input.email)
  form.set('look', formatLook(input.look))
  form.set('timezone', Intl.DateTimeFormat().resolvedOptions().timeZone)
  for (const item of input.items) {
    form.append('images[]', item.file, item.kind)
    form.append('blur_data_urls[]', item.blurDataUrl)
    form.append('dimensions[]', `${item.width}x${item.height}`)
  }
  return request<SealedSubmission>('/api/submissions', { method: 'POST', body: form })
}

/** A photo as a blob URL, which outlives its 5-minute link, or typed words as they are. */
export async function fetchContent({ kind, view_url: url }: { kind: Kind; view_url: string }): Promise<string> {
  const res = await fetch(url)
  if (!res.ok) throw new ApiFailure(res.status, 'image', "Couldn't load that one.")
  if (kind === 'text') return res.text()
  return URL.createObjectURL(await res.blob())
}
