import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { api, type Credential, type Me } from "../../api";

export function Layout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const me = useQuery({ queryKey: ["me"], queryFn: () => api<Me>("/auth/me"), retry: false });
  const credentials = useQuery({
    queryKey: ["/credentials"],
    queryFn: () => api<Credential[]>("/credentials"),
    enabled: me.isSuccess,
  });

  if (me.isError) return <Navigate to="/login" replace />;
  if (me.isPending || credentials.isPending) return null;
  // records live in Google Calendar, so onboarding comes first
  if (!credentials.data?.some((c) => c.kind === "google") && !pathname.startsWith("/app/onboarding")) {
    return <Navigate to="/app/onboarding" replace />;
  }

  const logout = async () => {
    await api("/auth/logout", {});
    queryClient.clear();
    navigate("/login");
  };
  const org = me.data.organization;

  return (
    <>
      <header className="top">
        <span className="logo">
          On<b>Time</b>
        </span>
        <nav className="tabs">
          <NavLink to="requests">Заявки</NavLink>
          <NavLink to="services">Услуги</NavLink>
          <NavLink to="staff">Мастера</NavLink>
          <NavLink to="workflows">Сценарии</NavLink>
          <NavLink to="executions">Запуски</NavLink>
          <NavLink to="credentials">Подключения</NavLink>
          <NavLink to="callbacks">Перезвонить</NavLink>
          <NavLink to="settings">Настройки</NavLink>
        </nav>
        <span className="org">{org.name}</span>
        <button className="btn" onClick={logout}>
          Выйти
        </button>
      </header>
      <main className="page">
        {!org.unp_verified && <p className="banner">УНП ещё проверяется — мы сообщим, когда реестр ответит</p>}
        <Outlet />
      </main>
    </>
  );
}
