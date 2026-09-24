/**
 * Question engine: conditional visibility + answer validation.
 * Used by the student form (instant feedback) and by the server (authoritative).
 */
import type { AnswerValue, Answers, FormQuestion, QuestionCondition, QuestionScope } from '../../types'
import { CORE_KEYS, TEXTAREA_MAX, TEXT_MAX } from './constants'
import {
  isValidEmail,
  isValidFacebook,
  isValidIdentifier,
  normalizeBdMobile,
  sanitizeText,
  toAsciiDigits,
} from './strings'

export function questionsForScope(questions: FormQuestion[], scope: QuestionScope): FormQuestion[] {
  return questions
    .filter((q) => q.scope === scope && q.active)
    .sort((a, b) => a.order - b.order || a.label.localeCompare(b.label))
}

function isAnswered(value: AnswerValue | undefined): boolean {
  if (value === undefined || value === null) return false
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === 'string') return value.trim().length > 0
  return true
}

export function evaluateCondition(condition: QuestionCondition | null, answers: Answers): boolean {
  if (!condition) return true
  const actual = answers[condition.key]
  if (condition.operator === 'answered') return isAnswered(actual)
  if (!isAnswered(actual)) return false
  const expected = condition.value
  if (condition.operator === 'includes') {
    const list = Array.isArray(actual) ? actual : [String(actual)]
    return list.includes(String(expected ?? ''))
  }
  if (condition.operator === 'eq') return String(actual) === String(expected ?? '')
  if (condition.operator === 'neq') return String(actual) !== String(expected ?? '')
  const a = Number(actual)
  const b = Number(expected)
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false
  switch (condition.operator) {
    case 'lte':
      return a <= b
    case 'lt':
      return a < b
    case 'gte':
      return a >= b
    case 'gt':
      return a > b
    default:
      return false
  }
}

/** Questions that should be shown given the current answers (conditions resolved in order). */
export function visibleQuestions(scopeQuestions: FormQuestion[], answers: Answers): FormQuestion[] {
  const visibleKeys = new Set<string>()
  const out: FormQuestion[] = []
  for (const q of scopeQuestions) {
    const dependsOnHidden = q.condition && !visibleKeys.has(q.condition.key) && scopeQuestions.some((o) => o.key === q.condition!.key)
    if (dependsOnHidden) continue
    if (evaluateCondition(q.condition, answers)) {
      visibleKeys.add(q.key)
      out.push(q)
    }
  }
  return out
}

export interface ValidationContext {
  /** Allowed values for the batch question (active batch ids). */
  batchIds?: string[]
  /** Error message language. */
  lang?: 'bn' | 'en'
}

export interface ValidationResult {
  ok: boolean
  /** Cleaned answers containing only visible questions. */
  value: Answers
  errors: Record<string, string>
}

const MESSAGES = {
  bn: {
    required: 'এই প্রশ্নের উত্তর দাও',
    rating: '১ থেকে ৫ এর মধ্যে rating দাও',
    option: 'তালিকা থেকে একটি অপশন বেছে নাও',
    mobile: 'সঠিক মোবাইল নম্বর লিখো (যেমন 01XXXXXXXXX)',
    identifier: 'সঠিক নম্বর/ID লিখো',
    facebook: 'Facebook profile link বা ID লিখো',
    email: 'সঠিক email লিখো',
    tooLong: 'লেখাটি অনেক বড় হয়ে গেছে',
    tooShort: 'আরেকটু বিস্তারিত লিখো',
  },
  en: {
    required: 'This field is required',
    rating: 'Choose a rating from 1 to 5',
    option: 'Choose a valid option',
    mobile: 'Enter a valid mobile number (01XXXXXXXXX)',
    identifier: 'Enter a valid number / ID',
    facebook: 'Enter a Facebook profile link or ID',
    email: 'Enter a valid email',
    tooLong: 'Text is too long',
    tooShort: 'Text is too short',
  },
}

function validateOne(
  q: FormQuestion,
  raw: unknown,
  ctx: ValidationContext,
): { value?: AnswerValue; error?: string } {
  const m = MESSAGES[ctx.lang ?? 'bn']
  const empty =
    raw === undefined ||
    raw === null ||
    (typeof raw === 'string' && raw.trim() === '') ||
    (Array.isArray(raw) && raw.length === 0)
  if (empty) return q.required ? { error: m.required } : {}

  switch (q.type) {
    case 'rating': {
      const n = typeof raw === 'number' ? raw : Number(toAsciiDigits(String(raw)))
      if (!Number.isInteger(n) || n < 1 || n > 5) return { error: m.rating }
      return { value: n }
    }
    case 'single_select': {
      const v = sanitizeText(raw, TEXT_MAX)
      const allowed = q.key === CORE_KEYS.batch && ctx.batchIds ? ctx.batchIds : q.options
      if (!allowed.includes(v)) return { error: m.option }
      return { value: v }
    }
    case 'multi_select': {
      const list = (Array.isArray(raw) ? raw : [raw]).map((x) => sanitizeText(x, TEXT_MAX))
      const unique = [...new Set(list)].filter(Boolean)
      if (unique.some((v) => !q.options.includes(v))) return { error: m.option }
      if (unique.length === 0) return q.required ? { error: m.required } : {}
      // Keep the admin-defined option order for stable storage.
      return { value: q.options.filter((o) => unique.includes(o)) }
    }
    case 'text': {
      const v = sanitizeText(raw, TEXT_MAX + 1)
      if (v.length > TEXT_MAX) return { error: m.tooLong }
      if (!v) return q.required ? { error: m.required } : {}
      switch (q.validation) {
        case 'bd_mobile': {
          const mobile = normalizeBdMobile(v)
          return mobile ? { value: mobile } : { error: m.mobile }
        }
        case 'phone_or_text': {
          if (!isValidIdentifier(v)) return { error: m.identifier }
          const mobile = normalizeBdMobile(v)
          return { value: mobile ?? toAsciiDigits(v).replace(/\s+/g, '') }
        }
        case 'facebook':
          return isValidFacebook(v) ? { value: v } : { error: m.facebook }
        case 'email':
          return isValidEmail(v) ? { value: v.toLowerCase() } : { error: m.email }
        default:
          if (q.required && v.length < 2) return { error: m.tooShort }
          return { value: v }
      }
    }
    case 'textarea': {
      const v = sanitizeText(raw, TEXTAREA_MAX + 1, true)
      if (v.length > TEXTAREA_MAX) return { error: m.tooLong }
      if (!v) return q.required ? { error: m.required } : {}
      return { value: v }
    }
    default:
      return { error: m.option }
  }
}

/**
 * Validates answers for one scope. Hidden (conditional) questions are dropped,
 * unknown keys are ignored — only the configured questions are stored.
 */
export function validateAnswers(
  scopeQuestions: FormQuestion[],
  answers: Answers | undefined,
  ctx: ValidationContext = {},
): ValidationResult {
  const input = answers ?? {}
  // Resolve visibility against a cleaned copy so conditions see normalized values.
  const errors: Record<string, string> = {}
  const value: Answers = {}
  const visible = visibleQuestions(scopeQuestions, input)
  for (const q of visible) {
    const result = validateOne(q, input[q.key], ctx)
    if (result.error) errors[q.key] = result.error
    else if (result.value !== undefined) value[q.key] = result.value
  }
  return { ok: Object.keys(errors).length === 0, value, errors }
}

/** Average of the answered rating questions (simple arithmetic mean). */
export function averageRating(scopeQuestions: FormQuestion[], answers: Answers | undefined): number | null {
  if (!answers) return null
  const nums = scopeQuestions
    .filter((q) => q.type === 'rating')
    .map((q) => answers[q.key])
    .filter((v): v is number => typeof v === 'number')
  if (!nums.length) return null
  return nums.reduce((a, b) => a + b, 0) / nums.length
}

export function formatAnswer(value: AnswerValue | undefined): string {
  if (value === undefined || value === null || value === '') return '—'
  if (Array.isArray(value)) return value.length ? value.join(', ') : '—'
  return String(value)
}
