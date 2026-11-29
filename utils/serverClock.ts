/**
 * Server clock: the time officers must use in reports.
 *
 * Set once per server, either by picking the server's time zone or by typing the time shown on
 * the server (the app then remembers the offset from UTC, rounded to 15 minutes). Pure helpers;
 * the React side lives in components/ServerClock.tsx.
 */

export type ServerClockSetting =
  | { mode: 'zone'; timeZone: string }
  | { mode: 'offset'; offsetMinutes: number }

/** What the formatter needs: format in this zone after shifting by this many ms. */
export interface ClockConfig {
  timeZone: string
  shiftMs: number
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

export function toClockConfig(setting: ServerClockSetting | null, fallbackZone = 'UTC'): ClockConfig {
  if (setting?.mode === 'zone' && isValidTimeZone(setting.timeZone)) return { timeZone: setting.timeZone, shiftMs: 0 }
  if (setting?.mode === 'offset' && Number.isFinite(setting.offsetMinutes)) {
    return { timeZone: 'UTC', shiftMs: setting.offsetMinutes * 60_000 }
  }
  return { timeZone: isValidTimeZone(fallbackZone) ? fallbackZone : 'UTC', shiftMs: 0 }
}

/**
 * Offset (minutes from UTC) for a server whose clock currently shows `hh:mm`, rounded to 15 minutes
 * and kept within real-world zones (UTC-12 … UTC+14).
 */
export function offsetFromServerTime(hhmm: string, now: Date = new Date()): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim())
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return null
  const utcMinutes = now.getUTCHours() * 60 + now.getUTCMinutes() + now.getUTCSeconds() / 60
  let diff = h * 60 + min - utcMinutes
  // choose the equivalent difference that lands in a real zone
  while (diff > 14 * 60) diff -= 24 * 60
  while (diff < -12 * 60) diff += 24 * 60
  return Math.round(diff / 15) * 15
}

/** Parts of the server time right now. */
export function serverParts(config: ClockConfig, now: Date = new Date()) {
  const shifted = new Date(now.getTime() + config.shiftMs)
  const parts: Record<string, string> = {}
  new Intl.DateTimeFormat('en-GB', {
    timeZone: config.timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })
    .formatToParts(shifted)
    .forEach((p) => (parts[p.type] = p.value))
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`, // for <input type="date">
    time: `${parts.hour}:${parts.minute}`, // for <input type="time">
    seconds: parts.second,
  }
}

/** Short label like "UTC+3", "UTC−5:30" or a zone name. */
export function clockLabel(setting: ServerClockSetting | null, config: ClockConfig, now: Date = new Date()): string {
  const offsetMin =
    setting?.mode === 'offset'
      ? setting.offsetMinutes
      : (() => {
          // derive the zone's current offset
          const p = serverParts(config, now)
          const asUtc = Date.UTC(+p.date.slice(0, 4), +p.date.slice(5, 7) - 1, +p.date.slice(8, 10), +p.time.slice(0, 2), +p.time.slice(3, 5))
          return Math.round((asUtc - Math.floor(now.getTime() / 60_000) * 60_000) / 60_000)
        })()
  if (offsetMin === 0) return 'UTC'
  const sign = offsetMin > 0 ? '+' : '−'
  const abs = Math.abs(offsetMin)
  return `UTC${sign}${Math.floor(abs / 60)}${abs % 60 ? `:${String(abs % 60).padStart(2, '0')}` : ''}`
}

/** Common zones for the picker (any IANA zone can also be typed). */
export const COMMON_ZONES = [
  'UTC',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Moscow',
  'Europe/Istanbul',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Australia/Sydney',
  'America/Sao_Paulo',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
]
