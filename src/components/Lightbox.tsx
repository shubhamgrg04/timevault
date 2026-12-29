import type { Kind } from '../../shared/api'
import { Dialog } from './Dialog'
import { Note } from './Note'
import { Button } from './ui'

export function Lightbox({ kind, content, onClose }: { kind: Kind; content: string; onClose: () => void }) {
  return (
    <Dialog
      label="Manifestation"
      onClose={onClose}
      className={`rounded-3xl bg-white ${kind === 'text' ? 'w-[min(94vw,34rem,72dvh)]' : 'w-[min(94vw,52rem)]'}`}
    >
      <div className="sticky top-0 z-10 flex justify-end p-3">
        <Button variant="primary" className="min-h-12" onClick={onClose}>
          Close
        </Button>
      </div>
      {kind === 'text' ? (
        <div className="aspect-4/5 px-3 pb-3">
          <Note text={content} className="rounded-2xl" />
        </div>
      ) : (
        <img src={content} alt="Photo at full size" className="mx-auto block h-auto max-w-full" />
      )}
    </Dialog>
  )
}
