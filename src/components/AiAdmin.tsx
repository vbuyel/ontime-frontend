import { useMutation } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { api } from "../api";
import { LABELS, useVoiceCall } from "./VoiceCall";

type Turn = { role: "user" | "assistant"; content: string };
type View = "home" | "consent" | "call" | "chat";

// three.js loads only when a client opens the window.
const Orb = lazy(() => import("./Orb").then(({ Orb }) => ({ default: Orb })));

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
const PHONE = icon("M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2");
const HANG_UP = icon("M3 15.5c5-5 13-5 18 0l-2.5 2.5-3.5-1.5v-3a9 9 0 0 0-6 0v3L5.5 18z");
const MINIMIZE = icon("M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7");
const SEND = icon("M5 12h13M13 6l6 6-6 6");

const GREETING = "Здравствуйте! Я AI-администратор. Подскажу по услугам и ценам и помогу записаться.";

/** The AI administrator: a call around the orb, or a text chat; the call needs consent and today's free minutes. */
export function AiAdmin({ slug, voice: voiceEnabled }: { slug: string; voice: boolean }) {
  const [view, setView] = useState<View | null>(null);
  const [consented, setConsented] = useState(false);
  const [closing, setClosing] = useState(false);
  const [history, setHistory] = useState<Turn[]>([]);
  const end = useRef<HTMLLIElement>(null);
  const voice = useVoiceCall(slug);
  const send = useMutation({
    mutationFn: ({ past, text }: { past: Turn[]; text: string }) =>
      api<{ reply: string; history: Turn[] }>(`/public/${slug}/assistant/chat`, { history: past, text }),
    onSuccess: (data) => setHistory(data.history),
  });
  const turns: Turn[] = send.isPending ? [...send.variables.past, { role: "user", content: send.variables.text }] : history;
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [turns.length, view]);

  /** Must run inside a click handler. */
  function call() {
    void voice.call();
    setView("call");
  }

  /** Ends the call and carries what was said into the text chat. */
  function toChat() {
    const past = [...history, ...voice.lines];
    voice.hangUp();
    setHistory(past);
    setView("chat");
    return past;
  }

  /** The opening animation played backwards, then the window is removed. */
  function close() {
    voice.hangUp();
    setClosing(true);
    setTimeout(() => (setView(null), setClosing(false)), 250);
  }

  if (!view)
    return (
      <button className="chat-fab" onClick={() => setView("home")}>
        Спросить AI-администратора
      </button>
    );

  if (view === "consent")
    return (
      <section className="chat consent" aria-label="AI-администратор">
        <h2>Нажимая «Согласен», вы подтверждаете:</h2>
        <ul>
          <li>вы говорите с искусственным интеллектом, а не с человеком — он может ошибаться;</li>
          <li>ваш голос передаётся сервисам распознавания и синтеза речи, чтобы ответить вам;</li>
          <li>минуты разговора ограничены — если закончатся, можно продолжить в чате.</li>
        </ul>
        <div className="actions">
          <button className="btn" onClick={() => setView("home")}>
            Отмена
          </button>
          <button className="btn primary" onClick={() => (setConsented(true), call())}>
            Согласен
          </button>
        </div>
      </section>
    );

  const calling = view === "call";
  const status = calling ? LABELS[voice.state] : voiceEnabled ? "Позвоните — подскажу по услугам и запишу" : "Голосовые минуты на сегодня закончились — напишите сообщение";

  return (
    <section className={`chat${closing ? " closing" : ""}`} aria-label="AI-администратор">
      <header>
        {view === "chat" ? (
          <button className="round" aria-label="К звонку" onClick={() => setView("home")}>
            {PHONE}
          </button>
        ) : (
          <span />
        )}
        <span className="title">
          <span className="ai-glow">AI</span>-администратор
        </span>
        <button className="round" aria-label="Свернуть" onClick={close}>
          {MINIMIZE}
        </button>
      </header>

      {view === "chat" ? (
        <ol aria-live="polite">
          <li className="assistant">{GREETING}</li>
          {turns.map((turn, index) => (
            <li key={index} className={turn.role}>
              {linked(turn.content)}
            </li>
          ))}
          {send.isPending && <li className="assistant typing">Печатает…</li>}
          <li ref={end} hidden />
        </ol>
      ) : (
        <div className="stage">
          <div className={`orb-box ${calling ? voice.state : "ready"}`}>
            <Suspense fallback={<div className="call-orb" />}>
              <Orb state={calling ? voice.state : "ready"} />
            </Suspense>
            {calling ? (
              <button
                className="press"
                aria-label={LABELS[voice.state]}
                disabled={voice.state !== "ready" && voice.state !== "recording"}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  voice.talk(true);
                }}
                onPointerUp={() => voice.talk(false)}
                onPointerCancel={() => voice.talk(false)}
                onContextMenu={(e) => e.preventDefault()}
              />
            ) : (
              <button className="dial" aria-label="Позвонить" disabled={!voiceEnabled} onClick={() => (consented ? call() : setView("consent"))}>
                {PHONE}
              </button>
            )}
          </div>
          <p aria-live="polite">{status}</p>
          {voice.error && <p className="err">{voice.error}</p>}
        </div>
      )}

      {send.error && <p className="err">{send.error.message}</p>}
      <div className="composer">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const content = String(new FormData(form).get("text")).trim();
            if (!content) return;
            const past = calling ? toChat() : history;
            setView("chat");
            send.mutate({ past, text: content }, { onSuccess: () => form.reset() });
          }}
        >
          <input name="text" placeholder="Или напишите сообщение…" autoComplete="off" aria-label="Сообщение" />
          <button disabled={send.isPending} aria-label="Отправить">
            {SEND}
          </button>
        </form>
        {calling && voice.state !== "ended" && (
          <button className="hang-up" aria-label="Завершить звонок" onClick={() => (voice.hangUp(), setView("home"))}>
            {HANG_UP}
          </button>
        )}
      </div>
      {view === "chat" && <small>Отвечает искусственный интеллект — он может ошибаться</small>}
    </section>
  );
}