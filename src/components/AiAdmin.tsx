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

/** One window for the AI administrator: text chat and/or voice call, whichever the organization enabled. */
export function AiAdmin({ slug, text, voice: voiceEnabled }: { slug: string; text: boolean; voice: boolean }) {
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
    return text || voiceEnabled ? (
      <button className="chat-fab" onClick={() => open(text ? "chat" : "voice")}>
        Спросить AI-администратора
      </button>
    ) : null;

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
      {text && (voiceEnabled || mode === "voice") && (
        <nav>
          <button aria-pressed={mode === "chat"} onClick={() => open("chat")}>
            Написать
          </button>
          <button aria-pressed={mode === "voice"} onClick={() => open("voice")}>
            Позвонить
          </button>
        </nav>
      )}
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
