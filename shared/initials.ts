/** One or two letters for a badge: from the name if there is one, otherwise from the email. */
export function initials(name: string | null, email: string): string {
  const from = (text: string, split: RegExp) => {
    const letters = text.split(split).flatMap((word) => word.match(/[\p{L}\p{N}]/u) ?? [])
    return (letters.length > 1 ? letters[0]! + letters.at(-1)! : (letters[0] ?? '')).toUpperCase()
  }
  return from(name ?? '', /\s+/) || from(email.split('@')[0]!, /[._+-]+/) || '?'
}
