import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { api, ApiError, type ClientAccount } from "../api";

/** What a visitor can do about an account: nothing is known → sign in or sign up; a client → the account; a business owner → the cabinet. */
export function useVisitor() {
  const account = useQuery({ queryKey: ["client-account"], queryFn: () => api<ClientAccount>("/client/account"), retry: false, staleTime: 60_000 });
  if (account.isPending) return "loading" as const;
  if (account.data) return "client" as const;
  return account.error instanceof ApiError && account.error.status === 403 ? ("owner" as const) : ("guest" as const);
}

/** Links for the top of public pages. */
export function AccountLinks() {
  const visitor = useVisitor();
  if (visitor === "loading") return null;
  return (
    <nav className="account-links" aria-label="Аккаунт">
      <a href="/landing.html">Для бизнеса</a>
      {visitor === "client" && <Link to="/account">Мой аккаунт</Link>}
      {visitor === "owner" && <Link to="/app">Кабинет бизнеса</Link>}
      {visitor === "guest" && (
        <>
          <Link to="/client/login">Войти</Link>
          <Link className="btn" to="/client/signup">
            Создать аккаунт
          </Link>
        </>
      )}
    </nav>
  );
}