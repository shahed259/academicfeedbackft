/** Cell <-> value helpers used by repositories. */
import type { AnswerValue, Answers, FormQuestion } from '../../src/types'
import { MULTI_VALUE_SEPARATOR } from '../../src/lib/core/constants'
import type { Row } from './tableStore'
import type { Cell } from './workbook/types'

export function str(cell: Cell | undefined): string {
  if (cell === null || cell === undefined) return ''
  return String(cell).trim()
}

export function bool(cell: Cell | undefined, fallback = false): boolean {
  if (typeof cell === 'boolean') return cell
  const s = str(cell).toLowerCase()
  if (!s) return fallback
  return ['true', '1', 'yes', 'y', 'active', 'on'].includes(s)
}

export function num(cell: Cell | undefined, fallback = 0): number {
  if (typeof cell === 'number') return cell
  const n = Number(str(cell))
  return Number.isFinite(n) && str(cell) !== '' ? n : fallback
}

export function list(cell: Cell | undefined): string[] {
  return str(cell)
    .split(/[;,]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function joinList(values: string[]): string {
  return values.join(MULTI_VALUE_SEPARATOR)
}

export function jsonCell<T>(cell: Cell | undefined, fallback: T): T {
  const s = str(cell)
  if (!s) return fallback
  try {
    return JSON.parse(s) as T
  } catch {
    return fallback
  }
}

/** Serializes an answer for storage (multi-select → "a; b"). */
export function answerToCell(value: AnswerValue | undefined): Cell {
  if (value === undefined) return null
  if (Array.isArray(value)) return joinList(value)
  return value
}

export function answersToRow(answers: Answers): Row {
  const row: Row = {}
  for (const [k, v] of Object.entries(answers)) if (v !== undefined) row[k] = answerToCell(v)
  return row
}

/** Parses every non-meta column into answers, using question types where known. */
export function rowToAnswers(row: Row, meta: Set<string>, questionsByKey: Map<string, FormQuestion>): Answers {
  const answers: Answers = {}
  for (const [key, cell] of Object.entries(row)) {
    if (meta.has(key) || cell === null || cell === '') continue
    const q = questionsByKey.get(key)
    if (q?.type === 'multi_select') {
      answers[key] = str(cell)
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean)
    } else if (q?.type === 'rating') {
      const n = num(cell, NaN)
      if (Number.isFinite(n)) answers[key] = n
    } else {
      answers[key] = typeof cell === 'number' ? cell : str(cell)
    }
  }
  return answers
}
