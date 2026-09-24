import { useQuery } from '@tanstack/react-query'
import { feedbackApi } from '@/services/feedbackApi'

export const FORM_CONFIG_KEY = ['form-config'] as const

export function useFormConfig() {
  return useQuery({
    queryKey: FORM_CONFIG_KEY,
    queryFn: feedbackApi.getFormConfig,
    staleTime: 5 * 60_000,
    retry: 2,
  })
}
