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

function elementFor(path: (typeof screens)[number]['path'], title: string) {
  switch (path) {
    case '/':
      return <LandingPage />
    case '/catalog':
      return <CatalogPage />
    case '/login':
      return <LoginPage />
    case '/register':
      return <CustomerRegisterPage />
    case '/register/individual':
      return <BusinessRegisterPage legalForm="individual" />
    case '/register/business':
      return <BusinessRegisterPage legalForm="legal_entity" />
    case '/forgot-password':
      return <ForgotPasswordPage />
    case '/reset-password':
      return <ResetPasswordPage />
    case '/accept-invitation':
      return <AcceptInvitationPage />
    case '/confirm-email':
      return <ConfirmEmailPage />
    case '/b/:orgId/masters/:id':
      return <MasterPage />
    case '/b/:orgId':
      return <StorefrontPage />
    case '/visits/:id/reschedule':
      return <ReschedulePage />
    case '/visits/:id':
      return <VisitPage />
    case '/visits':
      return <VisitsPage />
    case '/book':
      return <BookRoute />
    case '/ai/camera':
      return <AiCameraPage />
    case '/ai':
      return <AiPage />
    case '/work/portfolio':
      return <PortfolioPage />
    case '/work':
      return <WorkPage />
    case '/clients/:id':
      return <ClientPage />
    case '/clients':
      return <ClientsPage />
    case '/manage/analytics':
      return <AnalyticsPage />
    case '/manage/billing':
    case '/billing':
    case '/billing/connect':
      return <BillingPage />
    case '/manage/schedule':
      return <SchedulePage />
    case '/manage/services':
      return <ServicesPage />
    case '/manage/team/:id':
      return <TeamMemberPage />
    case '/manage/team':
      return <TeamPage />
    case '/manage':
      return <OverviewPage />
    case '/settings':
    case '/settings/integrations':
      return <SettingsPage />
    default:
      return <Screen title={title} />
  }
}

const router = createBrowserRouter([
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
])

export function AppRouter() {
  return <RouterProvider router={router} />
}
