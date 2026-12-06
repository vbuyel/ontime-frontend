import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLayoutEffect, useRef, type MouseEvent } from "react";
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
const LABELS = Object.fromEntries(SECTIONS);
// Related sections share one dropdown pill in the top bar. The pill sits where the group's first section is.
// Remove a line to split a group back into separate pills, or list other sections to build a new one.
const GROUPS: [label: string, sections: string[]][] = [
  ["Заявки", ["requests", "callbacks"]],
  ["Каталог", ["services", "staff"]],
  ["Автоматизация", ["workflows", "executions"]],
  ["Настройки", ["settings", "credentials"]],
];
const TOP = SECTIONS.flatMap(([to, label]) => {
  const group = GROUPS.find(([, sections]) => sections.includes(to));
  if (!group) return [{ to, label, sections: [to] }];
  return group[1][0] === to ? [{ to, label: group[0], sections: group[1] }] : [];
});
const isIn = (pathname: string, to: string) => pathname === `/app/${to}` || pathname.startsWith(`/app/${to}/`);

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
      const active = nav.current!.querySelector<HTMLElement>(".active");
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

  // a dropdown is a popover in the top layer, so it is placed under its pill by hand when the pill is clicked
  const open = (e: MouseEvent<HTMLButtonElement>, id: string) => {
    const { left, bottom } = e.currentTarget.getBoundingClientRect();
    const menu = document.getElementById(id)!;
    menu.style.left = `${left}px`;
    menu.style.top = `${bottom + 8}px`;
  };

  return (
    <>
      <nav className="tabs" ref={nav}>
        <i ref={indicator} />
        {TOP.map(({ to, label, sections }) =>
          sections.length === 1 ? (
            <NavLink key={to} to={to}>
              {label}
            </NavLink>
          ) : (
            <button
              key={to}
              type="button"
              className={sections.some((section) => isIn(pathname, section)) ? "active" : undefined}
              popovertarget={`drop-${to}`}
              aria-haspopup="menu"
              onClick={(e) => open(e, `drop-${to}`)}
            >
              {label}
            </button>
          ),
        )}
      </nav>
      {TOP.filter(({ sections }) => sections.length > 1).map(({ to, label, sections }) => (
        <div key={to} id={`drop-${to}`} className="menu drop" popover="auto">
          <small>{label}</small>
          {sections.map((section) => (
            <NavLink key={section} to={section} onClick={(e) => e.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover()}>
              {LABELS[section]}
            </NavLink>
          ))}
        </div>
      ))}
    </>
  );
}