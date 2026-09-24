import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2, LockKeyhole } from 'lucide-react'
import type { z } from 'zod'
import { BrandLogo } from '@/components/feedback/BrandLogo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { adminKeys, useAdminSession } from '@/hooks/useAdmin'
import { errorMessage } from '@/lib/api'
import { loginSchema } from '@/schemas/admin'
import { adminApi } from '@/services/adminApi'

type LoginValues = z.infer<typeof loginSchema>

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const qc = useQueryClient()
  const session = useAdminSession()
  const from = (location.state as { from?: string } | null)?.from ?? '/admin'
  const form = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { username: '', password: '' } })

  useEffect(() => {
    document.title = "Admin sign in — Fahad's Tutorial"
  }, [])

  const login = useMutation({
    mutationFn: (v: LoginValues) => adminApi.login(v.username, v.password),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: adminKeys.session })
      navigate(from.startsWith('/admin') && from !== '/admin/login' ? from : '/admin', { replace: true })
    },
  })

  if (session.data?.authenticated && !login.isPending && !login.isSuccess) return <Navigate to="/admin" replace />

  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-b from-primary/10 to-background px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl border bg-card p-7 shadow-soft">
        <BrandLogo className="mx-auto size-20" />
        <h1 className="mt-4 text-center text-xl font-bold">Admin Dashboard</h1>
        <p className="mt-1 text-center text-sm text-muted-foreground">SSC Academic Course Feedback</p>

        {session.data && !session.data.configured && (
          <p role="alert" className="mt-5 rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning">
            Admin login is not configured. Set ADMIN_USERNAME, ADMIN_PASSWORD_HASH and ADMIN_SESSION_SECRET (see README).
          </p>
        )}

        <form className="mt-6 flex flex-col gap-4" onSubmit={form.handleSubmit((v) => login.mutate(v))} noValidate>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="username">Username</Label>
            <Input id="username" autoComplete="username" autoFocus aria-invalid={!!form.formState.errors.username} {...form.register('username')} />
            {form.formState.errors.username && <p className="text-sm text-destructive">{form.formState.errors.username.message}</p>}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              aria-invalid={!!form.formState.errors.password}
              {...form.register('password')}
            />
            {form.formState.errors.password && <p className="text-sm text-destructive">{form.formState.errors.password.message}</p>}
          </div>
          {login.error && (
            <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {errorMessage(login.error)}
            </p>
          )}
          <Button type="submit" size="lg" disabled={login.isPending}>
            {login.isPending ? <Loader2 className="animate-spin" /> : <LockKeyhole />}
            Sign in
          </Button>
        </form>
      </div>
    </main>
  )
}
