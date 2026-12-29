export interface Env {
  DB: D1Database
  BUCKET: R2Bucket
  AUTH_SECRET: string
  APP_BASE_URL?: string
  EMAIL_FROM?: string
  RESEND_API_KEY?: string
}

export function baseUrl(env: Env, request: Request): string {
  return (env.APP_BASE_URL || new URL(request.url).origin).replace(/\/+$/, '')
}
