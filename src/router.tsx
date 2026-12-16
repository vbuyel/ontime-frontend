import type { ComponentType } from "react";
import { createBrowserRouter, Navigate } from "react-router";

const Stub = ({ title }: { title: string }) => <h1>{title}</h1>;

/** Each page is its own chunk: the booking page never downloads the cabinet or the workflow editor. */
const page = (load: () => Promise<ComponentType>) => async () => ({ Component: await load() });

export const router = createBrowserRouter([
  {
    path: "/app",
    lazy: page(() => import("./pages/app/Layout").then((m) => m.Layout)),
    children: [
      { index: true, element: <Navigate to="workflows" replace /> },
      { path: "onboarding/:step?", lazy: page(() => import("./pages/app/Onboarding").then((m) => m.Onboarding)) },
      { path: "profile", lazy: page(() => import("./pages/app/Profile").then((m) => m.Profile)) },
      { path: "requests", lazy: page(() => import("./pages/app/Requests").then((m) => m.Requests)) },
      { path: "calendar", lazy: page(() => import("./pages/app/Calendar").then((m) => m.Calendar)) },
      { path: "records", lazy: page(() => import("./pages/app/Records").then((m) => m.Records)) },
      { path: "analytics", lazy: page(() => import("./pages/app/Analytics").then((m) => m.Analytics)) },
      { path: "clients", lazy: page(() => import("./pages/app/Clients").then((m) => m.Clients)) },
      { path: "clients/:id", lazy: page(() => import("./pages/app/ClientCard").then((m) => m.ClientCard)) },
      { path: "reviews", lazy: page(() => import("./pages/app/Reviews").then((m) => m.Reviews)) },
      { path: "billing", lazy: page(() => import("./pages/app/Billing").then((m) => m.Billing)) },
      { path: "services", lazy: page(() => import("./pages/app/Services").then((m) => m.Services)) },
      { path: "staff", lazy: page(() => import("./pages/app/Staff").then((m) => m.Staff)) },
      { path: "workflows", lazy: page(() => import("./pages/app/Workflows").then((m) => m.Workflows)) },
      { path: "workflows/:id", lazy: page(() => import("./pages/app/WorkflowEditor").then((m) => m.WorkflowEditor)) },
      { path: "executions", lazy: page(() => import("./pages/app/Executions").then((m) => m.Executions)) },
      { path: "executions/:id", lazy: page(() => import("./pages/app/Executions").then((m) => m.Execution)) },
      { path: "settings", lazy: page(() => import("./pages/app/Settings").then((m) => m.Settings)) },
      { path: "callbacks", lazy: page(() => import("./pages/app/Callbacks").then((m) => m.Callbacks)) },
      { path: "credentials", lazy: page(() => import("./pages/app/Credentials").then((m) => m.Credentials)) },
    ],
  },
  { path: "/b/:slug", lazy: page(() => import("./pages/public/BookingPage").then((m) => m.BookingPage)) },
  { path: "/b/:slug/done/:token", lazy: page(() => import("./pages/public/DonePage").then((m) => m.DonePage)) },
  { path: "/c/:token", lazy: page(() => import("./pages/public/CancelPage").then((m) => m.CancelPage)) },
  { path: "/u/:token", lazy: page(() => import("./pages/public/UnsubscribePage").then((m) => m.UnsubscribePage)) },
  { path: "/catalog", lazy: page(() => import("./pages/public/CatalogPage").then((m) => m.CatalogPage)) },
  { path: "/client/login", lazy: page(() => import("./pages/auth/ClientAuthPage").then((m) => () => <m.ClientAuthPage mode="login" />)) },
  { path: "/client/signup", lazy: page(() => import("./pages/auth/ClientAuthPage").then((m) => () => <m.ClientAuthPage mode="signup" />)) },
  { path: "/account", lazy: page(() => import("./pages/auth/AccountPage").then((m) => m.AccountPage)) },
  { path: "/login", lazy: page(() => import("./pages/auth/LoginPage").then((m) => m.LoginPage)) },
  { path: "/reset", lazy: page(() => import("./pages/auth/ResetPage").then((m) => m.ResetPage)) },
  { path: "/confirm-change", lazy: page(() => import("./pages/auth/ConfirmChangePage").then((m) => m.ConfirmChangePage)) },
  { path: "*", element: <Stub title="Страница не найдена" /> },
]);