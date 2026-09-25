import { useRef, useState } from 'react'
import { ImageUp, Loader2, X } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { ImageCropDialog } from '@/components/admin/ImageCropDialog'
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

  // Teacher image crop states
  const [cropOpen, setCropOpen] = useState(false)
  const [cropImageSrc, setCropImageSrc] = useState('')

  const resetInput = () => {
    if (input.current) {
      input.current.value = ''
    }
  }

  const cleanupCropImage = () => {
    if (cropImageSrc) {
      URL.revokeObjectURL(cropImageSrc)
    }

    setCropImageSrc('')
  }

  const uploadImage = async (file: File) => {
    setBusy(true)

    try {
      const blob = await resizeImage(
        file,
        kind === 'teachers'
          ? {
              size: 256,
              square: true,
            }
          : {
              size: 512,
              square: false,
              quality: 0.9,
            },
      )

      const { url } = await adminApi.upload(blob, kind)

      onChange(url)

      toast.success('Image uploaded')
    } catch (error) {
      toast.error(errorMessage(error, 'Upload failed'))
    } finally {
      setBusy(false)
      resetInput()
    }
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return

    /*
     * Teacher photos:
     * Do NOT upload immediately.
     * First open the manual crop dialog.
     */
    if (kind === 'teachers') {
      cleanupCropImage()

      const objectUrl = URL.createObjectURL(file)

      setCropImageSrc(objectUrl)
      setCropOpen(true)

      return
    }

    /*
     * Logo:
     * Keep the existing upload behaviour.
     */
    await uploadImage(file)
  }

  const handleCropComplete = async (croppedFile: File) => {
    await uploadImage(croppedFile)
    cleanupCropImage()
  }

  const handleCropOpenChange = (open: boolean) => {
    setCropOpen(open)

    if (!open && !busy) {
      cleanupCropImage()
      resetInput()
    }
  }

  return (
    <>
      <div className="flex items-center gap-3">
        {preview(value)}

        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => onFile(event.target.files?.[0])}
        />

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          {busy ? (
            <Loader2 className="animate-spin" />
          ) : (
            <ImageUp />
          )}

          {value ? 'Change photo' : 'Upload photo'}
        </Button>

        {value && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => onChange('')}
          >
            <X />
            Remove
          </Button>
        )}
      </div>

      {kind === 'teachers' && cropImageSrc && (
        <ImageCropDialog
          open={cropOpen}
          imageSrc={cropImageSrc}
          onOpenChange={handleCropOpenChange}
          onCropComplete={handleCropComplete}
        />
      )}
    </>
  )
}