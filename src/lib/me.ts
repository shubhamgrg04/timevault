import { useEffect, useSyncExternalStore } from 'react'
import type { Me } from '../../shared/api'
import { getMe, logout } from './api'

// Shared by every page's header, so moving between pages doesn't ask again or flicker.
let user: Me['user'] = null
let asked = false
let latest = 0
const listeners = new Set<() => void>()

/** Call after anything that signs this browser in or out. */
export async function refreshMe() {
  asked = true
  const mine = ++latest
  try {
    const me = await getMe()
    if (mine !== latest) return
    user = me.user
    listeners.forEach((tell) => tell())
  } catch {
    // Only a badge: pages report their own connection trouble. The next page tries again.
    asked = false
  }
}

/**
 * Reloads instead of updating in place. Opened photos and words live in memory, and on a
 * shared screen none of them should outlast the person they were shown to.
 */
export async function signOut() {
  await logout()
  window.history.replaceState(null, '')
  window.location.reload()
}

const subscribe = (tell: () => void) => {
  listeners.add(tell)
  return () => void listeners.delete(tell)
}

export function useMe() {
  useEffect(() => {
    if (!asked) void refreshMe()
  }, [])
  return useSyncExternalStore(subscribe, () => user)
}
