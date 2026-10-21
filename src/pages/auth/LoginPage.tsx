import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import { api, formJson } from "../../api";
import { AuthCard } from "../../components/AuthCard";
import { Field } from "../../components/Field";

export function LoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const login = useMutation({
    mutationFn: (form: HTMLFormElement) => api("/auth/login", formJson(form)),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      navigate("/app");
    },
  });

  return (
    <AuthCard title="Вход в кабинет">
      <form onSubmit={(e) => (e.preventDefault(), login.mutate(e.currentTarget))}>
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <Field label="Пароль" name="password" type="password" autoComplete="current-password" />
        {login.error && <p className="err">{login.error.message}</p>}
        <button className="btn primary wide" disabled={login.isPending}>
          Войти
        </button>
      </form>
      <p className="links">
        <Link to="/reset">Забыли пароль?</Link>
        <a href="/#signup">Создать аккаунт</a>
      </p>
    </AuthCard>
  );
}
