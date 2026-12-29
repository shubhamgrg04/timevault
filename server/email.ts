import { HEX } from '../shared/look'
import { CODE_MINUTES } from './codes'
import { utf8ToBase64 } from './crypto'
import type { Env } from './env'

export interface Email {
  to: string
  subject: string
  html: string
  text: string
  ics?: string
}

/** Resolves to whether the message was accepted. Never throws: a sealed capsule outlives a failed email. */
export async function sendEmail(env: Env, email: Email): Promise<boolean> {
  if (!env.RESEND_API_KEY) {
    // Bodies contain sign-in codes, so they may only ever be printed on a developer's machine.
    if (!/^http:\/\/localhost(:|\/|$)/.test(env.APP_BASE_URL ?? '')) {
      console.error('RESEND_API_KEY is not set; email not sent')
      return false
    }
    console.log(
      `\n--- email (RESEND_API_KEY unset) ---\nTo: ${email.to}\nSubject: ${email.subject}\n\n${email.text}\n` +
        (email.ics ? `\n[timevault-reveal.ics]\n${email.ics.replace(/\r/g, '')}` : '') +
        '--- end email ---\n',
    )
    return true
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.EMAIL_FROM || 'Timevault <seal@timefold.app>',
        to: [email.to],
        subject: email.subject,
        html: email.html,
        text: email.text,
        attachments: email.ics && [
          {
            filename: 'timevault-reveal.ics',
            content: utf8ToBase64(email.ics),
            content_type: 'text/calendar; charset=utf-8; method=PUBLISH',
          },
        ],
      }),
    })
    if (!res.ok) console.error('Resend rejected email', res.status, await res.text())
    return res.ok
  } catch (e) {
    console.error('Resend request failed', e)
    return false
  }
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

interface Link {
  label: string
  url: string
}

function layout(heading: string, paragraphs: string[], action: Link | { code: string }, footnote: string, link?: Link): string {
  const { ink, white, pink, butter } = HEX
  // Mail clients won't load our display face; the heaviest rounded system fonts come closest.
  const display = "'Arial Rounded MT Bold','SF Pro Rounded',ui-rounded,Nunito,'Helvetica Neue',Arial,sans-serif"
  const sans = "-apple-system,'Segoe UI',Helvetica,Arial,sans-serif"
  const main =
    'code' in action
      ? `<span style="display:inline-block;background:${butter};color:${ink};font:800 ${action.code.length > 4 ? 38 : 54}px/1 ${display};letter-spacing:${action.code.length > 4 ? 5 : 12}px;padding:20px 16px 20px ${action.code.length > 4 ? 21 : 28}px;border-radius:24px;">${escapeHtml(action.code)}</span>`
      : `<a href="${escapeHtml(action.url)}" style="display:inline-block;background:${ink};color:${white};text-decoration:none;font:700 18px ${sans};padding:18px 30px;border-radius:99px;">${escapeHtml(action.label)}</a>`
  return `<!doctype html>
<html lang="en"><body style="margin:0;background:${pink};color:${ink};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${pink};"><tr><td align="center" style="padding:36px 16px 48px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;">
<tr><td style="font:800 26px ${display};color:${ink};padding:0 8px 20px;">Timevault</td></tr>
<tr><td style="background:${white};border-radius:28px;padding:36px 28px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="font:800 42px/1 ${display};color:${ink};">${escapeHtml(heading)}</td></tr>
${paragraphs.map((p) => `<tr><td style="padding-top:18px;font:400 17px/1.55 ${sans};color:${ink};">${escapeHtml(p)}</td></tr>`).join('\n')}
<tr><td style="padding:30px 0 28px;">${main}</td></tr>
<tr><td style="font:400 14px/1.55 ${sans};color:${ink};">${escapeHtml(footnote)}${link ? ` <a href="${escapeHtml(link.url)}" style="color:${ink};font-weight:700;">${escapeHtml(link.label)}</a>` : ''}</td></tr>
</table></td></tr></table></td></tr></table></body></html>`
}

const plain = (heading: string, paragraphs: string[], cta: Link, footnote: string) =>
  [heading, ...paragraphs, `${cta.label}: ${cta.url}`, footnote].join('\n\n')

const SIGN_IN_NOTE = "If you're signed out, we'll email you a code to get in."

export function sealedEmail(o: {
  groupName: string | null
  imageCount: number
  revealLabel: string
  revealYear: string
  vaultUrl: string
}): Pick<Email, 'subject' | 'html' | 'text'> {
  const count = o.imageCount === 1 ? '1 manifestation' : `${o.imageCount} manifestations`
  const args = [
    'Sealed. Shhh.',
    [
      `You sealed ${count}${o.groupName ? ` in ${o.groupName}` : ''}. The envelope opens on ${o.revealLabel}. A calendar invite is attached so you don't miss it.`,
      "Opening your vaults won't count as a peek. Everything stays blurred until you press and hold.",
    ],
    { label: 'Open My Vaults', url: o.vaultUrl },
    SIGN_IN_NOTE,
  ] as const
  return {
    subject: o.groupName ? `Sealed: ${o.groupName} on Timevault` : `Sealed: Your ${o.revealYear} Vault`,
    html: layout(args[0], [...args[1]], args[2], args[3]),
    text: plain(args[0], [...args[1]], args[2], args[3]),
  }
}

/** Solo dates have no offset, so they are read and printed as UTC to stay on the same wall-clock day. */
export function formatReveal(revealAt: string, timeZone: string) {
  const date = new Date(/Z$/.test(revealAt) ? revealAt : `${revealAt}Z`)
  return {
    label: new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone }).format(date),
    year: new Intl.DateTimeFormat('en-US', { year: 'numeric', timeZone }).format(date),
  }
}

/** Sent when inviting friends moves the date, because the first calendar invite is now wrong. */
export function movedEmail(o: { groupName: string; revealLabel: string; vaultUrl: string }): Pick<Email, 'subject' | 'html' | 'text'> {
  const args = [
    'New date.',
    [
      `${o.groupName} now opens on ${o.revealLabel}, and friends can join you.`,
      'A new calendar invite is attached. If the old one is still in your calendar, delete it.',
    ],
    { label: 'Open My Vaults', url: o.vaultUrl },
    SIGN_IN_NOTE,
  ] as const
  return {
    subject: `New date: ${o.groupName} on Timevault`,
    html: layout(args[0], [...args[1]], args[2], args[3]),
    text: plain(args[0], [...args[1]], args[2], args[3]),
  }
}

export function loginEmail(code: string): Pick<Email, 'subject' | 'html' | 'text'> {
  const heading = 'Knock knock.'
  const paragraphs = ['Type this code where you asked for it, and your vaults will open.']
  const footnote = `The code works for ${CODE_MINUTES} minutes. It opens everything you've sealed, so keep it to yourself. If you didn't ask for it, you can ignore this email.`
  return {
    // Not in the subject, for the same reason as below: someone else may be the one who asked.
    subject: 'Your Timevault code',
    html: layout(heading, paragraphs, { code }, footnote),
    text: [heading, ...paragraphs, `Your code: ${code}`, footnote].join('\n\n'),
  }
}

export function askEmail(o: {
  asker: string
  groupName: string
  imageCount: number
  code: string
  minutes: number
  declineUrl: string
}): Pick<Email, 'subject' | 'html' | 'text'> {
  const heading = `${o.asker} wants to open your envelope`
  const paragraphs = [
    `They're at the reveal for ${o.groupName}. To say yes, tell them this code or type it on their screen yourself.`,
    `After that, everyone who sealed in the group will see your ${o.imageCount === 1 ? 'manifestation' : `${o.imageCount} manifestations`}, and ${o.asker} can mark how each one turned out.`,
  ]
  const footnote = `The code works for ${o.minutes} minutes. Do nothing and your envelope stays sealed.`
  const no = { label: 'Say no', url: o.declineUrl }
  return {
    // The code stays out of the subject: a lock screen facing the room shouldn't give it away.
    subject: heading,
    html: layout(heading, paragraphs, { code: o.code }, footnote, no),
    text: [heading, ...paragraphs, `Your code: ${o.code}`, footnote, `${no.label}: ${no.url}`].join('\n\n'),
  }
}
