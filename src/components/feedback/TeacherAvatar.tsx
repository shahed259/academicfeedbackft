import { useState } from 'react'
import { cn, initials } from '@/lib/utils'

export function TeacherAvatar({
  name,
  photoUrl,
  className,
}: {
  name: string
  photoUrl?: string
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  const showPhoto = photoUrl && !failed

  return (
    <span
      className={cn(
        'inline-flex size-14 md:size-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-primary/15 to-brand-orange/15 text-base font-semibold text-primary ring-2 ring-white shadow-sm',
        className,
      )}
      aria-hidden="true"
    >
      {showPhoto ? (
        <img
          src={photoUrl}
          alt=""
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        initials(name)
      )}
    </span>
  )
}