import { useEffect, useState } from 'react'
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { domAnimation, LazyMotion, m } from 'framer-motion'
import {
  BarChart3,
  BookOpen,
  CalendarRange,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MessageSquareText,
  Settings,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { BrandLogo } from '@/components/feedback/BrandLogo'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { adminKeys, useAdminSession } from '@/hooks/useAdmin'
import { onUnauthorized } from '@/lib/api'
import { cn } from '@/lib/utils'
import { adminApi } from '@/services/adminApi'

const NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/courses', label: 'Courses', icon: BookOpen },
  { to: '/admin/teachers', label: 'Teachers', icon: GraduationCap },
  { to: '/admin/students', label: 'Students', icon: Users },
  { to: '/admin/responses', label: 'Responses', icon: MessageSquareText },
  { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
  { to: '/admin/forms-sheets', label: 'Forms & Sheets', icon: FileSpreadsheet },
  { to: '/admin/batches', label: 'Batches', icon: CalendarRange },
  { to: '/admin/questions', label: 'Questions', icon: ListChecks },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
]

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Admin" className="flex flex-col gap-0.5">
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30',
              isActive ? 'bg-primary text-primary-foreground shadow-sm' : 'text-foreground/80 hover:bg-accent hover:text-foreground',
            )
          }
        >
          <Icon className="size-[18px]" aria-hidden="true" />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}

/** Protects every /admin route and renders the sidebar layout. */
export default function AdminLayout() {
  const session = useAdminSession()
  const navigate = useNavigate()
  const location = useLocation()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)

  useEffect(
    () =>
      onUnauthorized(() => {
        qc.removeQueries({ queryKey: adminKeys.all })
        toast.error('Session expired — please sign in again.', { id: 'session-expired' })
        navigate('/admin/login', { replace: true, state: { from: location.pathname } })
      }),
    [navigate, qc, location.pathname],
  )

  useEffect(() => {
    document.title = "Admin — Fahad's Tutorial Feedback"
  }, [])

  if (session.isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center" aria-busy="true">
        <Skeleton className="h-10 w-48" />
      </div>
    )
  }
  if (!session.data?.authenticated) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />

  const logout = async () => {
    await adminApi.logout().catch(() => undefined)
    qc.removeQueries({ queryKey: adminKeys.all })
    navigate('/admin/login', { replace: true })
  }

  const brand = (
    <div className="flex items-center gap-2.5 px-2">
      <BrandLogo variant="mark" className="size-9" />
      <div className="leading-tight">
        <p className="text-sm font-bold">Fahad&apos;s Tutorial</p>
        <p className="text-xs text-muted-foreground">Feedback Admin</p>
      </div>
    </div>
  )

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r bg-card px-3 py-5 lg:flex">
        {brand}
        <div className="flex-1 overflow-y-auto">
          <NavList />
        </div>
        <div className="border-t pt-3">
          <p className="truncate px-3 pb-2 text-xs text-muted-foreground">Signed in as {session.data.username}</p>
          <Button variant="ghost" className="w-full justify-start" onClick={logout}>
            <LogOut /> Sign out
          </Button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b bg-card/95 px-4 py-2.5 backdrop-blur lg:hidden">
          <Button variant="ghost" size="icon" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu />
          </Button>
          {brand}
        </header>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="left" className="gap-6 px-3 py-5">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            {brand}
            <NavList onNavigate={() => setOpen(false)} />
            <Button variant="ghost" className="mt-auto justify-start" onClick={logout}>
              <LogOut /> Sign out
            </Button>
          </SheetContent>
        </Sheet>
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <ErrorBoundary key={location.pathname}>
            <LazyMotion features={domAnimation} strict>
              {/* Subtle page transition (Framer Motion is only loaded in the admin area). */}
              <m.div key={location.pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
                <Outlet />
              </m.div>
            </LazyMotion>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  )
}
