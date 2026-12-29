import { useEffect, useState } from 'react'
import type { RevealImage } from '../../shared/api'
import { fetchContent } from './api'

/**
 * Contents are fetched once and kept as blobs: signed URLs last five minutes and change on
 * every poll, but the evening doesn't end after five minutes.
 */
const cache = new Map<string, Promise<string>>()

export function loadRevealImage({ id, kind, view_url }: Pick<RevealImage, 'id' | 'kind' | 'view_url'>): Promise<string> {
  const hit = cache.get(id)
  if (hit) return hit
  if (!view_url) return Promise.reject(new Error('Not visible'))
  const load = fetchContent({ kind, view_url })
  cache.set(id, load)
  load.catch(() => cache.delete(id))
  return load
}

/** The photo's URL or the typed words; null until loaded. */
export function useRevealImage(image: RevealImage | undefined, enabled = true): string | null {
  const [loaded, setLoaded] = useState<{ id: string; url: string } | null>(null)
  const id = image?.id
  const kind = image?.kind
  const url = image?.view_url
  useEffect(() => {
    if (!enabled || !id || !kind || !url || loaded?.id === id) return
    let live = true
    loadRevealImage({ id, kind, view_url: url }).then(
      (blob) => live && setLoaded({ id, url: blob }),
      () => {}, // The next poll brings a fresh URL and this effect tries again.
    )
    return () => {
      live = false
    }
  }, [enabled, id, kind, url, loaded?.id])
  return loaded && loaded.id === id ? loaded.url : null
}
