/** Pure string helpers shared by browser and server. */

// Control characters and zero-width characters stripped from user input.
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = new RegExp('[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F\\u007F\\u200B-\\u200D\\u2060\\uFEFF]', 'g')

/** Removes control/zero-width characters, normalizes whitespace and trims. */
export function sanitizeText(value: unknown, maxLength = 2000, multiline = false): string {
  if (value === null || value === undefined) return ''
  let text = String(value).normalize('NFC').replace(CONTROL_CHARS, '')
  text = multiline
    ? text.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n')
    : text.replace(/\s+/g, ' ')
  text = text.trim()
  return text.length > maxLength ? text.slice(0, maxLength) : text
}

const BN_DIGITS = '০১২৩৪৫৬৭৮৯'

/** Converts Bengali digits to ASCII digits (students often type ০১৭...). */
export function toAsciiDigits(value: string): string {
  return value.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)))
}

/**
 * Normalizes a Bangladeshi mobile number to 01XXXXXXXXX.
 * Returns null when the value is not a valid BD mobile number.
 */
export function normalizeBdMobile(value: string): string | null {
  const digits = toAsciiDigits(value).replace(/[\s\-()]/g, '')
  const match = digits.match(/^(?:\+?88)?(01[3-9]\d{8})$/)
  return match ? match[1] : null
}

/** Phone number or other login identifier (e.g. email-less login numbers). */
export function normalizeIdentifier(value: string): string {
  const ascii = toAsciiDigits(value).trim()
  const asMobile = normalizeBdMobile(ascii)
  if (asMobile) return asMobile
  return ascii.replace(/\s+/g, '').toLowerCase()
}

export function isValidIdentifier(value: string): boolean {
  return /^[\p{L}\p{N}+\-_.@]{3,60}$/u.test(toAsciiDigits(value).replace(/\s+/g, ''))
}

/** Accepts a facebook.com / fb.com profile URL or a plain username / name. */
export function isValidFacebook(value: string): boolean {
  const v = value.trim()
  if (v.length < 2 || v.length > 200) return false
  if (/^https?:\/\//i.test(v)) {
    try {
      const url = new URL(v)
      return /(^|\.)(facebook\.com|fb\.com|fb\.me|m\.me)$/i.test(url.hostname)
    } catch {
      return false
    }
  }
  return /^[\p{L}\p{N}\p{M} ._\-@/()]+$/u.test(v)
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim())
}

/** ASCII URL slug. Falls back to `fallback` for names with no latin characters. */
export function slugify(value: string, fallback = 'item'): string {
  const slug = value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '')
  return slug || fallback
}

/** Returns `base`, or `base-2`, `base-3`… — whichever is not in `taken`. */
export function uniqueSlug(base: string, taken: Iterable<string>): string {
  const set = new Set(taken)
  if (!set.has(base)) return base
  let i = 2
  while (set.has(`${base}-${i}`)) i++
  return `${base}-${i}`
}

export function keyify(value: string): string {
  const key = slugify(value, 'question').replace(/-/g, '_')
  return /^[a-z]/.test(key) ? key.slice(0, 40) : `q_${key}`.slice(0, 40)
}

/** Short random id (not security sensitive). */
export function randomId(prefix = '', length = 10): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789'
  const bytes = new Uint8Array(length)
  globalThis.crypto.getRandomValues(bytes)
  let out = ''
  for (const b of bytes) out += alphabet[b % alphabet.length]
  return prefix ? `${prefix}_${out}` : out
}

export function uuid(): string {
  return globalThis.crypto.randomUUID()
}

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
