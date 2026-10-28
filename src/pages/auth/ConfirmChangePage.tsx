import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { api } from "../../api";
import { AuthCard } from "../../components/AuthCard";

/** The link mailed to the current address: the change happens only when the owner presses the button. */
export function ConfirmChangePage() {
  const token = useSearchParams()[0].get("token");
  const queryClient = useQueryClient();
  const confirm = useMutation({
    mutationFn: () => api("/auth/change", { token }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["me"] }),
  });

  return (
    <AuthCard title="Изменение данных входа">
      {confirm.isSuccess ? (
        <p>Данные для входа изменены.</p>
      ) : (
        <>
          <p className="hint">Подтвердите, что это вы запросили смену email или пароля.</p>
          {(!token || confirm.error) && <p className="err">{token ? confirm.error?.message : "Ссылка недействительна"}</p>}
          <button className="btn primary wide" disabled={!token || confirm.isPending} onClick={() => confirm.mutate()}>
            Подтвердить изменение
          </button>
        </>
      )}
      <p className="links">
        <Link to="/login">Перейти ко входу</Link>
      </p>
    </AuthCard>
  );
}