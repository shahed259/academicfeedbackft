/** Simple, transparent statistics — arithmetic means and counts only. */

export function mean(values: Array<number | null | undefined>): number | null {
  const nums = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
  if (!nums.length) return null
  return nums.reduce((a, b) => a + b, 0) / nums.length
}

export function round(value: number | null, digits = 2): number | null {
  if (value === null || !Number.isFinite(value)) return null
  const f = 10 ** digits
  return Math.round(value * f) / f
}

/** Counts of 1..5 ratings (index 0 = 1 star). */
export function ratingDistribution(values: Array<unknown>): number[] {
  const out = [0, 0, 0, 0, 0]
  for (const v of values) {
    const n = typeof v === 'number' ? v : Number(v)
    if (Number.isInteger(n) && n >= 1 && n <= 5) out[n - 1]++
  }
  return out
}

export function percent(part: number, total: number): number {
  if (!total) return 0
  return Math.round((part / total) * 1000) / 10
}

export function formatRating(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return value.toFixed(digits)
}
