import type { Env } from '../../../server/env'
import { json } from '../../../server/http'
import { clearedCookie } from '../../../server/session'

export const onRequestPost: PagesFunction<Env> = () => json({ ok: true }, 200, { 'Set-Cookie': clearedCookie })
