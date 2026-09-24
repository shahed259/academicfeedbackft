import { createBrowserRouter } from 'react-router-dom'
import FeedbackFlowPage from '@/pages/student/FeedbackFlowPage'
import { NotFound, RouteError } from './RouteError'

const lazyPage = (loader: () => Promise<{ default: React.ComponentType }>) => async () => ({ Component: (await loader()).default })

export const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    children: [
      // Student portal (eager — the main entry point)
      { path: '/', element: <FeedbackFlowPage /> },
      { path: '/feedback', element: <FeedbackFlowPage /> },
      { path: '/f/:slug', element: <FeedbackFlowPage /> },
      { path: '/thank-you', lazy: lazyPage(() => import('@/pages/student/SuccessPage')) },
      { path: '/f/:slug/thank-you', lazy: lazyPage(() => import('@/pages/student/SuccessPage')) },

      // Admin (lazy — never downloaded by students)
      { path: '/admin/login', lazy: lazyPage(() => import('@/pages/admin/LoginPage')) },
      {
        path: '/admin',
        lazy: lazyPage(() => import('@/components/admin/AdminLayout')),
        children: [
          { index: true, lazy: lazyPage(() => import('@/pages/admin/DashboardPage')) },
          { path: 'courses', lazy: lazyPage(() => import('@/pages/admin/CoursesPage')) },
          { path: 'courses/:courseId', lazy: lazyPage(() => import('@/pages/admin/CourseDetailPage')) },
          { path: 'teachers', lazy: lazyPage(() => import('@/pages/admin/TeachersPage')) },
          { path: 'teachers/:teacherId', lazy: lazyPage(() => import('@/pages/admin/TeacherDetailPage')) },
          { path: 'students', lazy: lazyPage(() => import('@/pages/admin/StudentsPage')) },
          { path: 'students/:uuid', lazy: lazyPage(() => import('@/pages/admin/StudentDetailPage')) },
          { path: 'responses', lazy: lazyPage(() => import('@/pages/admin/ResponsesPage')) },
          { path: 'reports', lazy: lazyPage(() => import('@/pages/admin/ReportsPage')) },
          { path: 'forms-sheets', lazy: lazyPage(() => import('@/pages/admin/FormsSheetsPage')) },
          { path: 'batches', lazy: lazyPage(() => import('@/pages/admin/BatchesPage')) },
          { path: 'questions', lazy: lazyPage(() => import('@/pages/admin/QuestionsPage')) },
          { path: 'settings', lazy: lazyPage(() => import('@/pages/admin/SettingsPage')) },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
])
