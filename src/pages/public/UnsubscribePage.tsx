import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { api } from "../../api";

/** The «Отписаться» link of a marketing email. */
export function UnsubscribePage() {
  const { token } = useParams() as { token: string };
  const result = useQuery({
    queryKey: ["unsubscribe", token],
    queryFn: () => api<{ org_name: string }>(`/public/unsubscribe/${token}`),
    retry: false,
  });

  if (result.isPending) return null;
  return (
    <main className="booking">
      <section className="card">
        {result.isError ? (
          <h1>{result.error.message}</h1>
        ) : (
          <>
            <h1>Вы отписались от рассылки</h1>
            <p className="hint">«{result.data.org_name}» больше не будет присылать вам акции и новости. Уведомления о ваших записях продолжат приходить.</p>
          </>
        )}
      </section>
    </main>
  );
}
