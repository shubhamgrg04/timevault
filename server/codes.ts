import { HttpError } from './http'

/** Shared by the codes that sign you in and the ones that let a friend open your envelope. */
export const CODE_MINUTES = 10
export const MAX_TRIES = 5

export function makeCode(digits: number): string {
  const size = 10 ** digits
  const fair = Math.floor(2 ** 32 / size) * size
  const n = new Uint32Array(1)
  // Values past the last full round would make low codes likelier.
  do crypto.getRandomValues(n)
  while (n[0]! >= fair)
  return String(n[0]! % size).padStart(digits, '0')
}

export const deadCode = () => new HttpError(410, 'code_expired', 'That code no longer works. Email a new one.')

export function wrongCode(tries: number) {
  const left = MAX_TRIES - tries
  if (left <= 0) return new HttpError(410, 'code_expired', "That's not it, and that code is used up. Email a new one.")
  return new HttpError(400, 'wrong_code', `That's not it. ${left} ${left === 1 ? 'try' : 'tries'} left.`)
}
