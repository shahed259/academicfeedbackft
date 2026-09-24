import { cn } from '@/lib/utils'

/** Official Fahad's Tutorial logo (full badge or the compact FT mark). */
export function BrandLogo({ variant = 'badge', src, className }: { variant?: 'badge' | 'mark'; src?: string; className?: string }) {
  if (variant === 'mark') {
    return <img src="/logo/mark.webp" alt="Fahad's Tutorial" width={40} height={40} className={cn('size-9 object-contain', className)} />
  }
  const custom = src && src !== '/logo/logo-256.webp'
  return (
    <img
      src={custom ? src : '/logo/logo-256.webp'}
      srcSet={custom ? undefined : '/logo/logo-256.webp 1x, /logo/logo.webp 2x'}
      alt="Fahad's Tutorial — Infinity is the limit"
      width={128}
      height={128}
      className={cn('size-28 object-contain', className)}
      decoding="async"
    />
  )
}
