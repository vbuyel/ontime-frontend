import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLayoutEffect, useRef } from "react";
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { api, type Credential, type Me } from "../../api";

const SECTIONS = [
  ["profile", "Кабинет"],
  ["requests", "Заявки"],
  ["records", "Записи"],
  ["clients", "Клиенты"],
  ["analytics", "Аналитика"],
  ["services", "Услуги"],
  ["staff", "Мастера"],
  ["workflows", "Сценарии"],
  ["executions", "Запуски"],
  ["credentials", "Подключения"],
  ["callbacks", "Перезвонить"],
  ["settings", "Настройки"],
];

export function Layout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const menu = useRef<HTMLDivElement>(null);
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
        <Tabs pathname={pathname} />
        <span className="sp" />
        <button className="org" popovertarget="org-menu">
          <span>{org.name}</span>
        </button>
        <div className="menu" id="org-menu" popover="auto" ref={menu}>
          <small>{me.data.email}</small>
          <div className="menu-nav">
            {SECTIONS.map(([to, label]) => (
              <NavLink key={to} to={to} onClick={() => menu.current?.hidePopover()}>
                {label}
              </NavLink>
            ))}
          </div>
          <a href={`/b/${org.slug}`} target="_blank" rel="noreferrer" onClick={() => menu.current?.hidePopover()}>
            Открыть страницу записи ↗
          </a>
          <button onClick={logout}>Выйти</button>
        </div>
      </header>
      <main className="page">
        {!org.unp_verified && <p className="banner">УНП ещё проверяется — мы сообщим, когда реестр ответит</p>}
        <Outlet />
      </main>
    </>
  );
}

/** Section pills; one ink indicator slides under the active one. */
function Tabs({ pathname }: { pathname: string }) {
  const nav = useRef<HTMLElement>(null);
  const indicator = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const place = () => {
      const active = nav.current!.querySelector<HTMLElement>("a.active");
      indicator.current!.style.width = `${active?.offsetWidth ?? 0}px`;
      indicator.current!.style.transform = `translateX(${active?.offsetLeft ?? 0}px)`;
      active?.scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    place();
    requestAnimationFrame(() => (nav.current!.dataset.ready = ""));
    document.fonts.ready.then(place);
    addEventListener("resize", place);
    return () => removeEventListener("resize", place);
  }, [pathname]);

  return (
    <nav className="tabs" ref={nav}>
      <i ref={indicator} />
      {SECTIONS.map(([to, label]) => (
        <NavLink key={to} to={to}>
          {label}
        </NavLink>
      ))}
    </nav>
  );
}