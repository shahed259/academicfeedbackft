import { Toaster as Sonner, type ToasterProps } from 'sonner'

/** shadcn/ui Toast (Sonner). */
function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="top-center"
      richColors
      closeButton
      toastOptions={{ classNames: { toast: 'font-sans rounded-xl', title: 'font-semibold' } }}
      {...props}
    />
  )
}

export { Toaster }
