import { describe, expect, it } from 'vitest'
import { SEED_QUESTIONS } from '../src/data/seed'
import { averageRating, questionsForScope, validateAnswers, visibleQuestions } from '../src/lib/core/questions'
import { normalizeBdMobile, sanitizeText, slugify } from '../src/lib/core/strings'

const course = questionsForScope(SEED_QUESTIONS, 'course')
const teacher = questionsForScope(SEED_QUESTIONS, 'teacher')
const info = questionsForScope(SEED_QUESTIONS, 'student_info')
const fullCourse = { clarity: 5, content_quality: 4, materials: 4, exam_support: 5, overall_course_rating: 5, course_pace: 'ঠিক ছিল' }

describe('conditional logic', () => {
  it('hides the course follow-up for ratings 4–5 and shows it for ≤ 3', () => {
    expect(visibleQuestions(course, { overall_course_rating: 4 }).map((q) => q.key)).not.toContain('course_improvement_reasons')
    expect(visibleQuestions(course, { overall_course_rating: 3 }).map((q) => q.key)).toContain('course_improvement_reasons')
  })

  it('requires follow-up only when visible, and drops hidden answers', () => {
    const low = validateAnswers(course, { ...fullCourse, overall_course_rating: 2 })
    expect(low.ok).toBe(false)
    expect(low.errors.course_improvement_reasons).toBeDefined()
    const high = validateAnswers(course, { ...fullCourse, course_improvement_reasons: ['Class Pace'] })
    expect(high.ok).toBe(true)
    expect(high.value.course_improvement_reasons).toBeUndefined()
  })

  it('teacher follow-up follows overall_teacher_rating', () => {
    const r = validateAnswers(teacher, { explanation: 3, engagement: 3, guidance: 3, overall_teacher_rating: 1 })
    expect(r.errors.teacher_improvement_reasons).toBeDefined()
  })
})

describe('validation', () => {
  it('rejects ratings outside 1–5 and unknown options', () => {
    expect(validateAnswers(course, { ...fullCourse, clarity: 6 }).errors.clarity).toBeDefined()
    expect(validateAnswers(course, { ...fullCourse, course_pace: 'hacked' }).errors.course_pace).toBeDefined()
  })

  it('keeps multi-select in admin order and removes duplicates', () => {
    const r = validateAnswers(course, { ...fullCourse, overall_course_rating: 3, course_improvement_reasons: ['Class Pace', 'Course Content', 'Class Pace'] })
    expect(r.value.course_improvement_reasons).toEqual(['Course Content', 'Class Pace'])
  })

  it('normalizes Bangladeshi mobile numbers including Bengali digits', () => {
    expect(normalizeBdMobile('০১৭১২৩৪৫৬৭৮')).toBe('01712345678')
    expect(normalizeBdMobile('+8801712345678')).toBe('01712345678')
    expect(normalizeBdMobile('01212345678')).toBeNull()
    const r = validateAnswers(
      info,
      {
        student_name: 'Rahim',
        batch_id: 'ssc-2027',
        school_name: 'Ideal',
        mobile_number: '01712 345 678',
        facebook_id: 'https://facebook.com/rahim',
        website_login_number: '01812345678',
      },
      { batchIds: ['ssc-2027'] },
    )
    expect(r.ok).toBe(true)
    expect(r.value.mobile_number).toBe('01712345678')
  })

  it('rejects inactive batches and non-facebook URLs', () => {
    const r = validateAnswers(
      info,
      { student_name: 'A B', batch_id: 'ssc-2030', school_name: 'X', mobile_number: '01712345678', facebook_id: 'https://evil.com/x', website_login_number: '0171' },
      { batchIds: ['ssc-2027'] },
    )
    expect(r.errors.batch_id).toBeDefined()
    expect(r.errors.facebook_id).toBeDefined()
  })

  it('computes simple arithmetic averages only from rating questions', () => {
    expect(averageRating(course, { clarity: 5, content_quality: 3, course_pace: 'ঠিক ছিল' })).toBe(4)
  })
})

describe('strings', () => {
  it('sanitizes control and zero-width characters', () => {
    expect(sanitizeText('  hi\u0000​ there  ')).toBe('hi there')
  })
  it('slugifies names', () => {
    expect(slugify('Bangladesh & Global Studies')).toBe('bangladesh-and-global-studies')
    expect(slugify('বাংলা', 'course')).toBe('course')
  })
})
