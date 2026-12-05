// "Is Rishi reachable right now?" Pure, so it is easy to test. Online window: 09:00-23:00 in the profile's timezone.
export const ONLINE_FROM = 9 * 60
export const ONLINE_TO = 23 * 60

const pad = (n: number) => String(n).padStart(2, '0')

function zoneParts(now: Date, tz: string) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
  const o = Object.fromEntries(f.formatToParts(now).map((p) => [p.type, p.value]))
  return { h: +o.hour, m: +o.minute, asUtc: Date.UTC(+o.year, +o.month - 1, +o.day, +o.hour, +o.minute) }
}

/** `aheadMin` is how far the zone is ahead of the visitor in minutes (negative = behind), or null in the same zone. */
export function presence(now: Date, tz: string, visitorOffsetMin = -now.getTimezoneOffset()) {
  const z = zoneParts(now, tz)
  const mins = z.h * 60 + z.m
  const zoneOffset = Math.round((z.asUtc - Math.floor(now.getTime() / 60000) * 60000) / 60000)
  const diff = zoneOffset - visitorOffsetMin
  return { time: `${pad(z.h)}:${pad(z.m)}`, online: mins >= ONLINE_FROM && mins < ONLINE_TO, aheadMin: diff === 0 ? null : diff }
}

export function formatAhead(diff: number) {
  const a = Math.abs(diff)
  const h = Math.floor(a / 60)
  const m = a % 60
  const t = h && m ? `${h}h ${m}m` : h ? `${h}h` : `${m}m`
  return `${t} ${diff > 0 ? 'ahead of you' : 'behind you'}`
}
