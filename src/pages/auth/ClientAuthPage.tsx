import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import { api, formJson } from "../../api";
import { AuthCard } from "../../components/AuthCard";
import { Field, PhoneField } from "../../components/Field";

/** Sign-up and login of a client account (a user without a business): `/client/signup` and `/client/login`. */
export function ClientAuthPage({ mode }: { mode: "login" | "signup" }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const signup = mode === "signup";
  const submit = useMutation({
    mutationFn: (form: HTMLFormElement) => {
      const { phone, ...rest } = formJson(form);
      return api<unknown>(signup ? "/auth/client/signup" : "/auth/client/login", signup ? { ...rest, phone: `+375${phone}` } : rest);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["client-account"] });
      navigate("/account");
    },
  });

  return (
    <AuthCard title={signup ? "Создать аккаунт клиента" : "Вход для клиентов"}>
      <form onSubmit={(e) => (e.preventDefault(), submit.mutate(e.currentTarget))}>
        {signup && (
          <div className="pair fields">
            <Field label="Фамилия" name="last_name" autoComplete="family-name" maxLength={100} />
            <Field label="Имя" name="first_name" autoComplete="given-name" maxLength={100} />
          </div>
        )}
        <Field label="Email" name="email" type="email" autoComplete="email" />
        {signup && <PhoneField />}
        <Field label={signup ? "Пароль (не менее 8 символов)" : "Пароль"} name="password" reveal minLength={signup ? 8 : undefined} maxLength={72} autoComplete={signup ? "new-password" : "current-password"} />
        {submit.error && <p className="err">{submit.error.message}</p>}
        <button className="btn primary wide" disabled={submit.isPending}>
          {signup ? "Создать аккаунт" : "Войти"}
        </button>
      </form>
      <p className="links">
        {signup ? <Link to="/client/login">Уже есть аккаунт</Link> : <Link to="/client/signup">Создать аккаунт</Link>}
        <Link to="/reset">Забыли пароль?</Link>
      </p>
      <p className="links">
        <Link to="/catalog">Каталог бизнесов</Link>
        <Link to="/login">Вход для бизнеса</Link>
      </p>
    </AuthCard>
  );
}