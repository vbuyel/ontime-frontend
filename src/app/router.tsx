import type { ReactNode } from 'react'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { NotFoundPage } from '@/app/NotFoundPage.tsx'
import { Screen } from '@/app/Screen.tsx'
import { AiCameraPage } from '@/features/ai/AiCameraPage.tsx'
import { AiPage } from '@/features/ai/AiPage.tsx'
import { BookRoute } from '@/features/booking/BookPage.tsx'
import { CatalogPage } from '@/features/catalog/CatalogPage.tsx'
import { ClientPage } from '@/features/clients/ClientPage.tsx'
import { ClientsPage } from '@/features/clients/ClientsPage.tsx'
import { AnalyticsPage } from '@/features/manage/AnalyticsPage.tsx'
import { BillingPage } from '@/features/manage/BillingPage.tsx'
import { OverviewPage } from '@/features/manage/OverviewPage.tsx'
import { SchedulePage } from '@/features/manage/SchedulePage.tsx'
import { ServicesPage } from '@/features/manage/ServicesPage.tsx'
import { TeamMemberPage } from '@/features/manage/TeamMemberPage.tsx'
import { TeamPage } from '@/features/manage/TeamPage.tsx'
import { AcceptInvitationPage } from '@/features/entry/AcceptInvitationPage.tsx'
import { BusinessRegisterPage } from '@/features/entry/BusinessRegisterPage.tsx'
import { ConfirmEmailPage } from '@/features/entry/ConfirmEmailPage.tsx'
import { CustomerRegisterPage } from '@/features/entry/CustomerRegisterPage.tsx'
import { ForgotPasswordPage } from '@/features/entry/ForgotPasswordPage.tsx'
import { ResetPasswordPage } from '@/features/entry/ResetPasswordPage.tsx'
import { LandingPage } from '@/features/landing/LandingPage.tsx'
import { LoginPage } from '@/features/login/LoginPage.tsx'
import { SettingsPage } from '@/features/settings/SettingsPage.tsx'
import { PortfolioPage } from '@/features/work/PortfolioPage.tsx'
import { WorkPage } from '@/features/work/WorkPage.tsx'
import { MasterPage } from '@/features/storefront/MasterPage.tsx'
import { StorefrontPage } from '@/features/storefront/StorefrontPage.tsx'
import { ReschedulePage } from '@/features/visits/ReschedulePage.tsx'
import { VisitPage } from '@/features/visits/VisitPage.tsx'
import { VisitsPage } from '@/features/visits/VisitsPage.tsx'
import { Shell } from '@/shells/Shell.tsx'

const screens = [
  { path: '/', title: 'Главная' },
  { path: '/catalog', title: 'Каталог услуг' },
  { path: '/login', title: 'Вход' },
  { path: '/register', title: 'Регистрация клиента' },
  { path: '/register/individual', title: 'Регистрация ИП' },
  { path: '/register/business', title: 'Регистрация юридического лица' },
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
  { path: '/ai/camera', title: 'AI Камера' },
  { path: '/ai', title: 'AI Камера' },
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
  { path: '/billing/connect', title: 'Подписка и выплаты' },
  { path: '/billing', title: 'Подписка и выплаты' },
  { path: '/manage', title: 'Обзор' },
  { path: '/settings/integrations', title: 'Настройки, вкладка календаря' },
  { path: '/settings', title: 'Настройки' },
] as const

type ScreenPath = (typeof screens)[number]['path']

/** The page of each path; a path without one shows the placeholder screen. */
const PAGES: Partial<Record<ScreenPath, () => ReactNode>> = {
  '/': () => <LandingPage />,
  '/catalog': () => <CatalogPage />,
  '/login': () => <LoginPage />,
  '/register': () => <CustomerRegisterPage />,
  '/register/individual': () => <BusinessRegisterPage legalForm="individual" />,
  '/register/business': () => <BusinessRegisterPage legalForm="legal_entity" />,
  '/forgot-password': () => <ForgotPasswordPage />,
  '/reset-password': () => <ResetPasswordPage />,
  '/accept-invitation': () => <AcceptInvitationPage />,
  '/confirm-email': () => <ConfirmEmailPage />,
  '/b/:orgId/masters/:id': () => <MasterPage />,
  '/b/:orgId': () => <StorefrontPage />,
  '/visits/:id/reschedule': () => <ReschedulePage />,
  '/visits/:id': () => <VisitPage />,
  '/visits': () => <VisitsPage />,
  '/book': () => <BookRoute />,
  '/ai/camera': () => <AiCameraPage />,
  '/ai': () => <AiPage />,
  '/work/portfolio': () => <PortfolioPage />,
  '/work': () => <WorkPage />,
  '/clients/:id': () => <ClientPage />,
  '/clients': () => <ClientsPage />,
  '/manage/analytics': () => <AnalyticsPage />,
  '/manage/billing': () => <BillingPage />,
  '/billing': () => <BillingPage />,
  '/billing/connect': () => <BillingPage />,
  '/manage/schedule': () => <SchedulePage />,
  '/manage/services': () => <ServicesPage />,
  '/manage/team/:id': () => <TeamMemberPage />,
  '/manage/team': () => <TeamPage />,
  '/manage': () => <OverviewPage />,
  '/settings': () => <SettingsPage />,
  '/settings/integrations': () => <SettingsPage />,
}

function elementFor(path: ScreenPath, title: string) {
  const page = PAGES[path]
  return page ? page() : <Screen title={title} />
}

const router = createBrowserRouter(
  [
    {
      element: <Shell />,
      children: [
        ...screens.map((screen) => ({
          path: screen.path,
          element: elementFor(screen.path, screen.title),
        })),
        { path: '*', element: <NotFoundPage /> },
      ],
    },
  ],
  // Vite injects BASE_URL from `base` (e.g. /market-view-frontend/ on GitHub Pages).
  { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' },
)

export function AppRouter() {
  return <RouterProvider router={router} />
}
