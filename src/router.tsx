import { createBrowserRouter, Navigate } from "react-router";
import { Callbacks } from "./pages/app/Callbacks";
import { Credentials } from "./pages/app/Credentials";
import { Execution, Executions } from "./pages/app/Executions";
import { Layout } from "./pages/app/Layout";
import { Onboarding } from "./pages/app/Onboarding";
import { Requests } from "./pages/app/Requests";
import { Services } from "./pages/app/Services";
import { Settings } from "./pages/app/Settings";
import { Staff } from "./pages/app/Staff";
import { WorkflowEditor } from "./pages/app/WorkflowEditor";
import { Workflows } from "./pages/app/Workflows";
import { LoginPage } from "./pages/auth/LoginPage";
import { ResetPage } from "./pages/auth/ResetPage";
import { BookingPage } from "./pages/public/BookingPage";
import { CancelPage } from "./pages/public/CancelPage";
import { DonePage } from "./pages/public/DonePage";
import { UnsubscribePage } from "./pages/public/UnsubscribePage";

const Stub = ({ title }: { title: string }) => <h1>{title}</h1>;

export const router = createBrowserRouter([
  {
    path: "/app",
    element: <Layout />,
    children: [
      { index: true, element: <Navigate to="workflows" replace /> },
      { path: "onboarding/:step?", element: <Onboarding /> },
      { path: "requests", element: <Requests /> },
      { path: "services", element: <Services /> },
      { path: "staff", element: <Staff /> },
      { path: "workflows", element: <Workflows /> },
      { path: "workflows/:id", element: <WorkflowEditor /> },
      { path: "executions", element: <Executions /> },
      { path: "executions/:id", element: <Execution /> },
      { path: "settings", element: <Settings /> },
      { path: "callbacks", element: <Callbacks /> },
      { path: "credentials", element: <Credentials /> },
    ],
  },
  { path: "/b/:slug", element: <BookingPage /> },
  { path: "/b/:slug/done/:token", element: <DonePage /> },
  { path: "/c/:token", element: <CancelPage /> },
  { path: "/u/:token", element: <UnsubscribePage /> },
  { path: "/login", element: <LoginPage /> },
  { path: "/reset", element: <ResetPage /> },
  { path: "*", element: <Stub title="Страница не найдена" /> },
]);
