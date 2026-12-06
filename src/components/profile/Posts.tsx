import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { api, upload, type Highlight, type Location, type Post, type PostPage } from "../../api";
import { moment } from "../../format";
import { Field } from "../Field";

type Form = "post" | "highlight" | null;

export function Posts({ userId, canEdit, locationId, locations }: { userId: number; canEdit: boolean; locationId: number | null; locations: Location[] }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Form>(null);
  const [open, setOpen] = useState<Post | null>(null);
  const [highlight, setHighlight] = useState<Highlight | null>(null);
  const posts = useInfiniteQuery({
    queryKey: ["/profile/posts", userId, locationId],
    queryFn: ({ pageParam }) =>
      api<PostPage>(`/profile/${userId}/posts?limit=12${pageParam ? `&cursor=${pageParam}` : ""}${locationId === null ? "" : `&location_id=${locationId}`}`),
    initialPageParam: "",
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
  const highlights = useQuery({ queryKey: ["/profile/highlights", userId], queryFn: () => api<Highlight[]>(`/profile/${userId}/highlights`) });
  const removeHighlight = useMutation({
    mutationFn: (id: number) => api(`/profile/highlights/${id}`, undefined, "DELETE"),
    onSuccess: () => (setHighlight(null), refresh()),
  });

  // a post changes the counters in the header too
  const refresh = () => Promise.all(["/profile/posts", "/profile/highlights", "/profile/me"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
  const done = () => (setForm(null), refresh());
  const all = posts.data?.pages.flatMap((page) => page.items) ?? [];
  const shown = highlight ? all.filter((post) => highlight.post_ids.includes(post.id)) : all;

  return (
    <div className="stack">
      {(canEdit || (highlights.data?.length ?? 0) > 0) && (
        <ul className="highlights">
          {highlights.data?.map((item) => (
            <li key={item.id}>
              <button className={`hl${item.id === highlight?.id ? " sel" : ""}`} aria-pressed={item.id === highlight?.id} onClick={() => setHighlight(item.id === highlight?.id ? null : item)}>
                <i>
                  <img src={item.cover_url} alt="" />
                </i>
                <span>{item.title}</span>
              </button>
              {canEdit && (
                <button className="x" aria-label={`Удалить хайлайт «${item.title}»`} onClick={() => confirm(`Удалить хайлайт «${item.title}»?`) && removeHighlight.mutate(item.id)}>
                  ×
                </button>
              )}
            </li>
          ))}
          {canEdit && (
            <li>
              <button className="hl" onClick={() => setForm("highlight")}>
                <i>+</i>
                <span>Новый</span>
              </button>
            </li>
          )}
        </ul>
      )}
      {removeHighlight.error && <p className="err">{removeHighlight.error.message}</p>}
      {form === "post" && <NewPost locations={locations} onDone={done} onCancel={() => setForm(null)} />}
      {form === "highlight" && <NewHighlight posts={all} onDone={done} onCancel={() => setForm(null)} />}
      {canEdit && !form && (
        <div className="actions">
          <button className="btn" onClick={() => setForm("post")}>
            + Новая публикация
          </button>
        </div>
      )}
      {posts.error && <p className="err">{posts.error.message}</p>}
      {!posts.isPending && shown.length === 0 && <p>{canEdit ? "Публикаций пока нет — добавьте первые работы." : "Публикаций пока нет."}</p>}
      <ul className="posts">
        {shown.map((post) => (
          <li key={post.id}>
            <button aria-label={post.caption || "Открыть публикацию"} onClick={() => setOpen(post)}>
              <img src={post.media_urls[0]} alt="" loading="lazy" />
              {post.media_urls.length > 1 && <em>1/{post.media_urls.length}</em>}
            </button>
          </li>
        ))}
      </ul>
      {posts.hasNextPage && (
        <div className="actions">
          <button className="btn" disabled={posts.isFetchingNextPage} onClick={() => posts.fetchNextPage()}>
            Показать ещё
          </button>
        </div>
      )}
      {open && (
        <PostDialog
          post={open}
          place={locations.find((location) => location.id === open.location_id)}
          canEdit={canEdit}
          onClose={() => setOpen(null)}
          onRemoved={() => (setOpen(null), refresh())}
        />
      )}
    </div>
  );
}

/** A native modal: Esc, the backdrop and focus trapping come from the browser. */
function PostDialog({ post, place, canEdit, onClose, onRemoved }: { post: Post; place?: Location; canEdit: boolean; onClose: () => void; onRemoved: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const remove = useMutation({ mutationFn: () => api(`/profile/posts/${post.id}`, undefined, "DELETE"), onSuccess: onRemoved });
  useEffect(() => dialog.current?.showModal(), []);

  return (
    <dialog className="post" ref={dialog} onClose={onClose} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
      <div className="shots">
        {post.media_urls.map((url) => (
          <img key={url} src={url} alt="" />
        ))}
      </div>
      <div className="post-body">
        {post.caption && <p>{post.caption}</p>}
        <small>{[place?.name, moment(post.created_at)].filter(Boolean).join(" · ")}</small>
        {remove.error && <p className="err">{remove.error.message}</p>}
        <div className="actions">
          <button className="btn" onClick={() => dialog.current?.close()}>
            Закрыть
          </button>
          {canEdit && (
            <button className="btn" disabled={remove.isPending} onClick={() => confirm("Удалить публикацию?") && remove.mutate()}>
              Удалить
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}

function NewPost({ locations, onDone, onCancel }: { locations: Location[]; onDone: () => void; onCancel: () => void }) {
  const create = useMutation({
    mutationFn: async (form: HTMLFormElement) => {
      const data = new FormData(form);
      const media = await Promise.all((data.getAll("files") as File[]).map((file) => upload(file, "post")));
      return api("/profile/posts", {
        media_ids: media.map((item) => item.media_id),
        caption: data.get("caption"),
        location_id: Number(data.get("location_id")) || null,
      });
    },
    onSuccess: onDone,
  });

  return (
    <form className="card" onSubmit={(e) => (e.preventDefault(), create.mutate(e.currentTarget))}>
      <h2>Новая публикация</h2>
      <label>
        Фото
        <input type="file" name="files" accept="image/*" multiple required />
      </label>
      <label>
        Подпись
        <textarea name="caption" maxLength={500} />
      </label>
      {locations.length > 0 && (
        <label>
          Точка
          <select name="location_id">
            <option value="">Без привязки</option>
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {create.error && <p className="err">{create.error.message}</p>}
      <div className="actions">
        <button className="btn primary" disabled={create.isPending}>
          {create.isPending ? "Загружаем…" : "Опубликовать"}
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Отмена
        </button>
      </div>
    </form>
  );
}

function NewHighlight({ posts, onDone, onCancel }: { posts: Post[]; onDone: () => void; onCancel: () => void }) {
  const create = useMutation({
    mutationFn: async (form: HTMLFormElement) => {
      const data = new FormData(form);
      const cover = await upload(data.get("cover") as File, "highlight");
      return api("/profile/highlights", { title: data.get("title"), cover_media_id: cover.media_id, post_ids: data.getAll("post_ids").map(Number) });
    },
    onSuccess: onDone,
  });

  return (
    <form className="card" onSubmit={(e) => (e.preventDefault(), create.mutate(e.currentTarget))}>
      <h2>Новый хайлайт</h2>
      <Field label="Название" name="title" maxLength={20} />
      <label>
        Обложка
        <input type="file" name="cover" accept="image/*" required />
      </label>
      <p className="lbl">Публикации в хайлайте</p>
      {posts.length === 0 && <p className="hint">Сначала добавьте публикации.</p>}
      <div className="picks">
        {posts.map((post) => (
          <label key={post.id} className="pick">
            <input type="checkbox" name="post_ids" value={post.id} />
            <img src={post.media_urls[0]} alt="" />
          </label>
        ))}
      </div>
      {create.error && <p className="err">{create.error.message}</p>}
      <div className="actions">
        <button className="btn primary" disabled={create.isPending || posts.length === 0}>
          {create.isPending ? "Загружаем…" : "Создать"}
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Отмена
        </button>
      </div>
    </form>
  );
}