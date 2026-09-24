import { useSearchParams } from 'react-router-dom'
import { ResponsesTable } from '@/components/admin/ResponsesTable'
import { ErrorState, LoadingBlock, PageHeader } from '@/components/admin/common'
import { useAdminConfig } from '@/hooks/useAdmin'

export default function ResponsesPage() {
  const [params] = useSearchParams()
  const { data: config, isLoading, error, refetch } = useAdminConfig()
  if (isLoading) return <LoadingBlock rows={6} />
  if (error || !config) return <ErrorState error={error} onRetry={() => refetch()} />
  return (
    <div>
      <PageHeader title="Responses" description="Every submission, newest first. Open one to see answers, add a note or exclude spam/test entries from reports." />
      <ResponsesTable config={config} initial={{ course_id: params.get('course_id') ?? undefined, batch_id: params.get('batch_id') ?? undefined }} />
    </div>
  )
}
