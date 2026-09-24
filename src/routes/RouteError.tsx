import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom'
import { ErrorFallback } from '@/components/common/ErrorBoundary'
import { CenteredCard } from '@/components/feedback/StatusScreens'
import { Button } from '@/components/ui/button'

export function RouteError() {
  const error = useRouteError()
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />
  const chunkFailed = error instanceof Error && /dynamically imported module|Loading chunk/i.test(error.message)
  if (!chunkFailed) console.error('[route error]', error)
  return <ErrorFallback onRetry={() => window.location.reload()} />
}

export function NotFound() {
  return (
    <CenteredCard
      title="পেজটি পাওয়া যায়নি"
      action={
        <Button asChild>
          <Link to="/">Feedback ফর্মে যাও</Link>
        </Button>
      }
    >
      The page you are looking for does not exist.
    </CenteredCard>
  )
}
