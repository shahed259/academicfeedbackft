import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { errorMessage } from '@/lib/api'
import { adminApi } from '@/services/adminApi'
import { FORM_CONFIG_KEY } from './useFormConfig'

export const adminKeys = {
  all: ['admin'] as const,
  session: ['admin', 'session'] as const,
  config: ['admin', 'config'] as const,
  summary: ['admin', 'summary'] as const,
  sheets: ['admin', 'sheets'] as const,
}

export function useAdminSession() {
  return useQuery({ queryKey: adminKeys.session, queryFn: adminApi.session, staleTime: 60_000, retry: 1 })
}

export function useAdminConfig() {
  return useQuery({ queryKey: adminKeys.config, queryFn: () => adminApi.config(), staleTime: 30_000 })
}

/** Mutation with success/error toasts that refreshes admin data afterwards. */
export function useAdminMutation<TVars, TResult>(
  fn: (vars: TVars) => Promise<TResult>,
  opts: { success?: string | ((r: TResult, v: TVars) => string | null); onSuccess?: (r: TResult, v: TVars) => void } = {},
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: async (result, vars) => {
      await qc.invalidateQueries({ queryKey: adminKeys.all })
      qc.invalidateQueries({ queryKey: FORM_CONFIG_KEY })
      const msg = typeof opts.success === 'function' ? opts.success(result, vars) : opts.success
      if (msg) toast.success(msg)
      opts.onSuccess?.(result, vars)
    },
    onError: (error) => {
      toast.error(errorMessage(error))
    },
  })
}
