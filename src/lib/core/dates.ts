/** Timezone-aware date helpers (default Asia/Dhaka). Pure, no dependencies. */
import { DEFAULT_TIMEZONE } from './constants'

const formatterCache = new Map<string, Intl.DateTimeFormat>()

function dayFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatterCache.get(timeZone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
    formatterCache.set(timeZone, f)
  }
  return f
}

/** YYYY-MM-DD of an instant in the given timezone. */
export function localDay(value: string | Date, timeZone = DEFAULT_TIMEZONE): string {
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return ''
  try {
    return dayFormatter(timeZone).format(date)
  } catch {
    return dayFormatter(DEFAULT_TIMEZONE).format(date)
  }
}

export function addDays(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d + delta))
  return date.toISOString().slice(0, 10)
}

/** Every YYYY-MM-DD from `from` to `to` inclusive (max 400 days). */
export function dayRange(from: string, to: string): string[] {
  const out: string[] = []
  let cur = from
  while (cur <= to && out.length < 400) {
    out.push(cur)
    cur = addDays(cur, 1)
  }
  return out
}

/** True when the instant falls inside [from, to] (inclusive days, in timezone). */
export function inDayRange(value: string, from: string | undefined, to: string | undefined, timeZone = DEFAULT_TIMEZONE): boolean {
  if (!from && !to) return true
  const day = localDay(value, timeZone)
  if (!day) return false
  if (from && day < from) return false
  if (to && day > to) return false
  return true
}

export const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export function formatDateTime(value: string, timeZone = DEFAULT_TIMEZONE): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value || '—'
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatDay(day: string): string {
  if (!DAY_PATTERN.test(day)) return day
  const [y, m, d] = day.split('-').map(Number)
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  ) + (y !== new Date().getUTCFullYear() ? ` ${y}` : '')
}
