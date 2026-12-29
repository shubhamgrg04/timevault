/** Vague openers paired with a version you could actually check in December. */
export const EXAMPLES = [
  ['Start running', 'Run a half marathon'],
  ['Travel more', 'Do 2 international trips'],
  ['Read more', 'Finish 12 books'],
  ['Get fit', 'Do 10 pull-ups in a row'],
  ['Learn Spanish', 'Order dinner in Spanish'],
] as const

const VAGUE = /\b(more|less|better|improve|healthy|healthier|fit|fitter|happy|happier|rich|richer|try to|start \w+ing)\b/i
const NUMBER = /\d|\b(one|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|half|every|daily|weekly|once|twice)\b/i
const ASK: [RegExp, string][] = [
  [/\b(travel|trips?|countr|abroad)/i, 'How many trips?'],
  [/\b(read|books?)/i, 'How many books?'],
  [/\b(money|sav(e|ing)|earn|invest|rich)/i, 'How much?'],
  [/\b(run|walk|swim|cycl|jog)/i, 'How far?'],
  [/\b(gym|exercis|work(ing)? out|fit|health|yoga|sleep|meditat)/i, 'How often?'],
]

/** One short question for a manifestation that'd be hard to judge later, or null if it's fine. Only ever a hint. */
export function nudge(text: string): string | null {
  if (!VAGUE.test(text) || NUMBER.test(text) || text.trim().split(/\s+/).length > 7) return null
  return ASK.find(([topic]) => topic.test(text))?.[1] ?? 'How will you know you did it?'
}
