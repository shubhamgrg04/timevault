import { motion } from 'framer-motion'
import type { Kind } from '../../shared/api'
import { Note } from './Note'

/** A print with a thick white border: a photo, or typed words. Blank until its content has loaded. */
export function Print({ kind, content }: { kind: Kind; content: string | null }) {
  return (
    <span className="block size-full overflow-hidden rounded-[8%/5%] bg-white p-[4%] shadow-print">
      {content === null ? (
        <span className="block size-full animate-pulse rounded-[6%/4%] bg-ink/10" />
      ) : kind === 'text' ? (
        <Note text={content} className="rounded-[6%/4%]" />
      ) : (
        <motion.img
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          src={content}
          alt=""
          draggable={false}
          className="size-full rounded-[6%/4%] object-cover object-top"
        />
      )}
    </span>
  )
}
