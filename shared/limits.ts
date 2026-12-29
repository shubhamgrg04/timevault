export const MAX_IMAGES = 25
/** Longest typed manifestation, in characters. */
export const MAX_NOTE = 200
export const NOTE_MIME = 'text/plain'
export const MAX_FILE_BYTES = 10 * 1024 * 1024
/** One envelope's pictures together. The server holds an upload in memory, and has 128 MB to do it in. */
export const MAX_TOTAL_BYTES = 40 * 1024 * 1024
export const MAX_BLUR_CHARS = 32 * 1024
export const MAX_GROUP_NAME = 50
export const MAX_DISPLAY_NAME = 40
export const MAX_REVEAL_YEARS = 10
export const ALLOWED_MIME = ['image/png', 'image/jpeg', 'image/webp'] as const
export type AllowedMime = (typeof ALLOWED_MIME)[number]

export const isAllowedMime = (type: string): type is AllowedMime =>
  (ALLOWED_MIME as readonly string[]).includes(type)

export const isValidEmail = (email: string) =>
  email.length <= 254 && /^[^\s@<>(),;:"\\[\]]+@[^\s@<>(),;:"\\[\]]+\.[^\s@<>(),;:"\\[\].]{2,}$/.test(email)
