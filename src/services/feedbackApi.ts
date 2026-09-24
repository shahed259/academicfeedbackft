import type { PublicFormConfig, SubmissionPayload, SubmissionResult } from '@/types'
import { api } from '@/lib/api'

export const feedbackApi = {
  getFormConfig: () => api<PublicFormConfig>('get-form-config'),
  submit: (payload: SubmissionPayload) => api<SubmissionResult>('submit-feedback', { method: 'POST', body: payload }),
}
