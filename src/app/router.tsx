import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { NotFoundPage } from '@/app/NotFoundPage.tsx'
import { Screen } from '@/app/Screen.tsx'
import { LoginPage } from '@/features/login/LoginPage.tsx'
import { Shell } from '@/shells/Shell.tsx'

const screens = [
  { path: '/', title: 'Главная' },
  { path: '/login', title: 'Вход' },
  { path: '/register', title: 'Регистрация клиента' },
  { path: '/register/business', title: 'Регистрация салона' },
  { path: '/forgot-password', title: 'Забыли пароль' },
  { path: '/reset-password', title: 'Новый пароль' },
  { path: '/accept-invitation', title: 'Приглашение мастера' },
  { path: '/confirm-email', title: 'Подтверждение почты' },
  { path: '/b/:orgId/masters/:id', title: 'Публичный мастер' },
  { path: '/b/:orgId', title: 'Витрина' },
  { path: '/visits/:id/reschedule', title: 'Перенос' },
  { path: '/visits/:id', title: 'Визит' },
  { path: '/visits', title: 'Мои визиты' },
  { path: '/book', title: 'Запись' },
  { path: '/ai', title: 'Примерка' },
  { path: '/work/portfolio', title: 'Портфолио' },
  { path: '/work', title: 'Сегодня' },
  { path: '/clients/:id', title: 'Карточка клиента' },
  { path: '/clients', title: 'Клиенты' },
  { path: '/manage/schedule', title: 'Расписание' },
  { path: '/manage/services', title: 'Услуги' },
  { path: '/manage/team/:id', title: 'Карточка мастера' },
  { path: '/manage/team', title: 'Команда' },
  { path: '/manage/analytics', title: 'Аналитика' },
  { path: '/manage/billing', title: 'Подписка и выплаты' },
  { path: '/manage', title: 'Обзор' },
  { path: '/settings/integrations', title: 'Настройки, вкладка календаря' },
  { path: '/settings', title: 'Настройки' },
] as const

const foundationPaths = new Set<string>(['/visits', '/work', '/manage'])

const router = createBrowserRouter([
  {
    element: <Shell />,
    children: [
      ...screens.map((screen) => ({
        path: screen.path,
        element:
          screen.path === '/login' ? (
            <LoginPage />
          ) : (
            <Screen title={screen.title} showFoundation={foundationPaths.has(screen.path)} />
          ),
      })),
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

export function AppRouter() {
  return <RouterProvider router={router} />
}
