import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";

/** List + save (create or update) + remove for one generic CRUD endpoint of the backend. */
export function useCrud<T extends { id: number }>(path: string) {
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: [path], queryFn: () => api<T[]>(path) });
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: [path] });
  const save = useMutation({
    mutationFn: ({ id, ...body }: Record<string, unknown>) => (id ? api<T>(`${path}/${id}`, body, "PUT") : api<T>(path, body)),
    onSuccess,
  });
  const remove = useMutation({ mutationFn: (id: number) => api(`${path}/${id}`, undefined, "DELETE"), onSuccess });
  return { items: list.data ?? [], save, remove, error: save.error ?? remove.error };
}
