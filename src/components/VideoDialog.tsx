import { Dialog } from './Dialog'
import { Button } from './ui'

/** The two-minute tour. Mounted on demand, so nothing reaches YouTube until someone asks for it. */
export function VideoDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog label="Timevault video" onClose={onClose} className="w-[min(94vw,64rem,calc((100dvh-7rem)*16/9))] rounded-3xl">
      <div className="flex justify-end p-3">
        <Button className="min-h-12" onClick={onClose}>
          Close
        </Button>
      </div>
      <iframe
        src="https://www.youtube-nocookie.com/embed/iwxBsd_Brb4?autoplay=1&rel=0"
        title="How Timevault works"
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        // The site sends no referrer, and YouTube won't play for an embedder it can't identify.
        referrerPolicy="strict-origin-when-cross-origin"
        className="block aspect-video w-full bg-ink"
      />
    </Dialog>
  )
}
