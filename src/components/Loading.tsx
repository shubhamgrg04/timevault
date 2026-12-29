import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { Seal } from './Seal'

export function Loading({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="m-auto flex flex-col items-center gap-6 py-10">
      <motion.div animate={{ y: [0, -26, 0], rotate: [-10, 10, -10] }} transition={{ repeat: Infinity, duration: 0.9, ease: 'easeInOut' }} className="w-24">
        <Seal shape="flower" color="butter" mood="awake" />
      </motion.div>
      <p className="font-display text-3xl leading-none">{children}</p>
    </div>
  )
}
