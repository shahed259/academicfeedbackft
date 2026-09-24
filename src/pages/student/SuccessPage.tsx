import { CheckCircle2 } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { BrandLogo } from '@/components/feedback/BrandLogo'
import { useFormConfig } from '@/hooks/useFormConfig'
import { DEFAULT_SETTINGS } from '@/data/seed'

export default function SuccessPage() {
  const { data } = useFormConfig()
  const location = useLocation()
  const state = (location.state ?? {}) as { name?: string; submissionId?: string }
  const general = data?.settings.general ?? DEFAULT_SETTINGS.general

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border bg-card p-7 text-center shadow-soft">
        <BrandLogo src={general.logoUrl} className="mx-auto size-20" />
        <div className="mx-auto mt-5 flex size-16 items-center justify-center rounded-full bg-success-soft">
          <CheckCircle2 className="size-9 text-success" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-2xl font-bold">{state.name ? `ধন্যবাদ, ${state.name}!` : 'ধন্যবাদ!'}</h1>
        <p className="mt-3 leading-relaxed whitespace-pre-line text-muted-foreground" role="status">
          {general.thankYouText}
        </p>
        {state.submissionId && (
          <p className="mt-5 text-xs text-muted-foreground">
            Reference: <span className="font-mono">{state.submissionId.slice(0, 8).toUpperCase()}</span>
          </p>
        )}
      </div>
    </main>
  )
}
