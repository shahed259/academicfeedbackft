import { useCallback } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import type { StepId } from '@/lib/flow'
import { useFeedback } from '@/store/feedbackStore'

/** Step routing via ?step=… so the phone's back button moves between steps. */
export function useStepNavigation() {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { markStep } = useFeedback()
  const current = params.get('step') as StepId | null

  const go = useCallback(
    (step: StepId | null, opts: { replace?: boolean } = {}) => {
      if (step) markStep(step)
      setParams(step ? { step } : {}, { replace: opts.replace })
      window.scrollTo({ top: 0 })
    },
    [markStep, setParams],
  )

  const back = useCallback(
    (fallback: StepId | null) => {
      if (location.key !== 'default' && window.history.state?.idx > 0) navigate(-1)
      else go(fallback, { replace: true })
    },
    [go, location.key, navigate],
  )

  return { current, go, back }
}
