import { useRef, useState } from 'react'
import { ImageUp, Loader2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { errorMessage } from '@/lib/api'
import { resizeImage } from '@/lib/image'
import { adminApi } from '@/services/adminApi'

export function ImageUpload({
  value,
  onChange,
  kind,
  preview,
}: {
  value: string
  onChange: (url: string) => void
  kind: 'teachers' | 'logo'
  preview: (url: string) => React.ReactNode
}) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      const blob = await resizeImage(file, kind === 'teachers' ? { size: 256, square: true } : { size: 512, square: false, quality: 0.9 })
      const { url } = await adminApi.upload(blob, kind)
      onChange(url)
      toast.success('Image uploaded')
    } catch (error) {
      toast.error(errorMessage(error, 'Upload failed'))
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  return (
    <div className="flex items-center gap-3">
      {preview(value)}
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} tabIndex={-1} />
      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? <Loader2 className="animate-spin" /> : <ImageUp />} {value ? 'Change photo' : 'Upload photo'}
      </Button>
      {value && (
        <Button type="button" variant="ghost" size="sm" onClick={() => onChange('')} disabled={busy}>
          <X /> Remove
        </Button>
      )}
    </div>
  )
}
