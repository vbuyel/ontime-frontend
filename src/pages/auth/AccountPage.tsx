import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { api, ApiError, formJson, type ClientAccount } from "../../api";
import { Field } from "../../components/Field";
import { phoneDigits } from "../../format";

/** `/account`: view, change and delete the client account. */
export function AccountPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [phone, setPhone] = useState<string | null>(null);
  const account = useQuery({ queryKey: ["client-account"], queryFn: () => api<ClientAccount>("/client/account"), retry: false });
  const save = useMutation({
    mutationFn: (form: HTMLFormElement) => {
      const { first_name, last_name } = formJson(form);
      return api<ClientAccount>("/client/account", { first_name, last_name, phone: `+375${phoneDigits(phone ?? account.data?.phone ?? "")}` }, "PATCH");
    },
    onSuccess: (updated) => queryClient.setQueryData(["client-account"], updated),
  });
  const leave = async () => {
    await api("/auth/logout", {});
    queryClient.clear();
    navigate("/client/login");
  };
  const remove = useMutation({
    mutationFn: () => api("/client/account", undefined, "DELETE"),
    onSuccess: () => (queryClient.clear(), navigate("/")),
  });

  if (account.isPending) return null;
  if (account.error instanceof ApiError && account.error.status === 403) return <Navigate to="/app" replace />; // a business owner
  if (account.isError) return <Navigate to="/client/login" replace />;

  const data = account.data;
  return (
    <main className="booking">
      <h1>Мой аккаунт</h1>
      <form className="card" onSubmit={(e) => (e.preventDefault(), save.mutate(e.currentTarget))}>
        <h2>Данные</h2>
        <p className="hint">{data.email}</p>
        <div className="pair fields">
          <Field label="Фамилия" name="last_name" defaultValue={data.last_name} maxLength={100} />
          <Field label="Имя" name="first_name" defaultValue={data.first_name} maxLength={100} />
        </div>
        <label>
          Телефон
          <span className="phone">
            +375
            <input required inputMode="numeric" autoComplete="tel-national" placeholder="29 123 45 67" value={phone ?? phoneDigits(data.phone ?? "")} onChange={(e) => setPhone(phoneDigits(e.target.value))} />
          </span>
        </label>
        {save.error && <p className="err">{save.error.message}</p>}
        {save.isSuccess && <p className="ok">Сохранено</p>}
        <div className="actions">
          <button className="btn primary" disabled={save.isPending}>
            Сохранить
          </button>
          <button type="button" className="btn" onClick={leave}>
            Выйти
          </button>
        </div>
      </form>
      <section className="card danger">
        <h2>Удаление аккаунта</h2>
        <p className="hint">Мы удалим ваши личные данные и аккаунт. Прошлые записи останутся у бизнеса без ваших данных. Отменить это нельзя.</p>
        {remove.error && <p className="err">{remove.error.message}</p>}
        <button className="btn" disabled={remove.isPending} onClick={() => confirm("Удалить аккаунт и все личные данные? Это действие нельзя отменить.") && remove.mutate()}>
          Удалить аккаунт
        </button>
      </section>
      <p className="links">
        <Link to="/catalog">Каталог бизнесов</Link>
      </p>
    </main>
  );
}