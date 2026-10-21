import { useMutation } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { api, formJson } from "../../api";
import { AuthCard } from "../../components/AuthCard";
import { Field } from "../../components/Field";

export function ResetPage() {
  const token = useSearchParams()[0].get("token");
  const reset = useMutation({
    mutationFn: (form: HTMLFormElement) =>
      token ? api("/auth/reset", { ...formJson(form), token }) : api("/auth/reset-request", formJson(form)),
  });

  if (reset.isSuccess) {
    return (
      <AuthCard title="Восстановление пароля">
        <p>{token ? "Пароль изменён." : "Если этот email зарегистрирован, мы отправили на него ссылку. Она действует 1 час."}</p>
        <p className="links">
          <Link to="/login">Войти</Link>
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Восстановление пароля">
      <form onSubmit={(e) => (e.preventDefault(), reset.mutate(e.currentTarget))}>
        {token ? (
          <Field label="Новый пароль" name="password" type="password" minLength={8} autoComplete="new-password" />
        ) : (
          <Field label="Email" name="email" type="email" autoComplete="email" />
        )}
        {reset.error && <p className="err">{reset.error.message}</p>}
        <button className="btn primary wide" disabled={reset.isPending}>
          {token ? "Сохранить пароль" : "Отправить ссылку"}
        </button>
      </form>
      <p className="links">
        <Link to="/login">Вернуться ко входу</Link>
      </p>
    </AuthCard>
  );
}
