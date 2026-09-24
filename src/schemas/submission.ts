import { z } from 'zod'
import { UUID_PATTERN } from '../lib/core/strings'

const answerValue = z.union([
  z.number().finite(),
  z.string().max(4000),
  z.array(z.string().max(300)).max(40),
])

export const answersSchema = z.record(z.string().max(60), answerValue.optional()).refine((v) => Object.keys(v).length <= 80, {
  message: 'Too many answers',
})

const idSchema = z.string().min(1).max(80)

/** Envelope validation. Per-question validation happens against the live question config. */
export const submissionPayloadSchema = z.object({
  submission_id: z.string().regex(UUID_PATTERN, 'Invalid submission id'),
  source_form: z.enum(['master', 'direct']),
  direct_course_slug: z.string().max(80).optional(),
  student: answersSchema,
  courses: z
    .array(
      z.object({
        course_id: idSchema,
        answers: answersSchema,
        teachers: z.array(z.object({ teacher_id: idSchema, answers: answersSchema })).max(20),
      }),
    )
    .min(1, 'Select at least one course')
    .max(40),
  overall: answersSchema,
  website: z.string().max(200).optional(),
})

export type SubmissionPayloadInput = z.infer<typeof submissionPayloadSchema>
