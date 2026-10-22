import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { useVoiceCall, VoiceCall } from "./VoiceCall";

type Turn = { role: "user" | "assistant"; content: string };
type Mode = "chat" | "voice";

const linked = (text: string) =>
  text.split(/(https?:\/\/\S+)/).map((part, index) =>
    index % 2 ? (
      <a key={index} href={part} target="_blank" rel="noreferrer">
        {part}
      </a>
    ) : (
      part
    ),
  );

const icon = (path: string) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={path} />
  </svg>
);
const CHAT_ICON = icon("M4 5h16v11H8l-4 4z");
const MIC_ICON = icon("M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4");

/** One window for the AI administrator, with «Написать» / «Позвонить» tabs; the call needs today's free minutes. */
export function AiAdmin({ slug, voice: voiceEnabled }: { slug: string; voice: boolean }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [history, setHistory] = useState<Turn[]>([]);
  const end = useRef<HTMLLIElement>(null);
  const voice = useVoiceCall(slug);
  const send = useMutation({
    mutationFn: (content: string) =>
      api<{ reply: string; history: Turn[] }>(`/public/${slug}/assistant/chat`, { history, text: content }),
    onSuccess: (data) => setHistory(data.history),
  });
  const turns: Turn[] = send.isPending ? [...history, { role: "user", content: send.variables }] : history;
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [turns.length, mode]);

  function open(next: Mode) {
    if (next === "voice" && (mode !== "voice" || voice.state === "ended")) void voice.call();
    if (next === "chat") voice.hangUp();
    setMode(next);
  }

  function close() {
    voice.hangUp();
    setMode(null);
  }

  if (!mode)
    return (
      <button className="chat-fab" onClick={() => open("chat")}>
        Спросить AI-администратора
      </button>
    );

  return (
    <section className="chat" aria-label="AI-администратор">
      <header>
        <b>
          AI-администратор<small>Виртуальный помощник: подскажет по услугам и запишет</small>
        </b>
        <button aria-label="Закрыть" onClick={close}>
          ×
        </button>
      </header>
      <nav role="tablist" aria-label="Способ связи">
        <button role="tab" aria-selected={mode === "chat"} onClick={() => open("chat")}>
          {CHAT_ICON}
          Написать
        </button>
        <button
          role="tab"
          aria-selected={mode === "voice"}
          disabled={!voiceEnabled && mode !== "voice"}
          title={voiceEnabled ? undefined : "Лимит минут на сегодня исчерпан"}
          onClick={() => open("voice")}
        >
          {MIC_ICON}
          Позвонить
        </button>
      </nav>
      {mode === "voice" ? (
        <VoiceCall voice={voice} />
      ) : (
        <>
          <ol aria-live="polite">
            <li className="assistant">Здравствуйте! Я AI-администратор. Подскажу по услугам и ценам и помогу записаться.</li>
            {turns.map((turn, index) => (
              <li key={index} className={turn.role}>
                {linked(turn.content)}
              </li>
            ))}
            {send.isPending && <li className="assistant typing">Печатает…</li>}
            <li ref={end} hidden />
          </ol>
          {send.error && <p className="err">{send.error.message}</p>}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const content = String(new FormData(form).get("text")).trim();
              if (content) send.mutate(content, { onSuccess: () => form.reset() });
            }}
          >
            <input name="text" placeholder="Ваш вопрос" autoComplete="off" aria-label="Ваш вопрос" />
            <button className="btn primary" disabled={send.isPending} aria-label="Отправить">
              ↑
            </button>
          </form>
        </>
      )}
      <small>Отвечает искусственный интеллект — он может ошибаться</small>
    </section>
  );
}
