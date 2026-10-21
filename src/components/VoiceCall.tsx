import { useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useRef, useState } from "react";

type Line = { role: "user" | "assistant"; content: string };
export type State = "connecting" | "ready" | "recording" | "thinking" | "ended";

const LABELS: Record<State, string> = {
  connecting: "Соединяю…",
  ready: "Удерживайте и говорите",
  recording: "Говорите… отпустите, чтобы отправить",
  thinking: "AI-администратор отвечает…",
  ended: "Звонок завершён",
};

// three.js loads only when a client actually starts a call.
const Orb = lazy(() => import("./Orb").then(({ Orb }) => ({ default: Orb })));

const OPEN_IN_BROWSER = "Откройте страницу в Safari или Chrome — здесь микрофон недоступен";
const MIC_ERRORS: Record<string, string> = {
  "": OPEN_IN_BROWSER,
  NotAllowedError:
    "Разрешите доступ к микрофону в настройках браузера. Если страница открыта внутри приложения, откройте её в Safari или Chrome",
  NotFoundError: "Микрофон не найден",
  NotReadableError: "Микрофон занят другим приложением",
  SecurityError: OPEN_IN_BROWSER,
};

/** Push-to-talk call over `/ws/public/:slug/voice`; the minutes count while the call is open. */
export function useVoiceCall(slug: string) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<State>("ended");
  const [lines, setLines] = useState<Line[]>([]);
  const [error, setError] = useState<string | null>(null);
  const socket = useRef<WebSocket | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const speaker = useRef<AudioContext | null>(null);
  useEffect(() => () => socket.current?.close(), []);

  /** Must run inside a click handler. */
  async function call() {
    // Created inside the click, so browsers let it play replies that arrive seconds later.
    speaker.current ??= new AudioContext();
    void speaker.current.resume();
    setState("connecting");
    setLines([]);
    setError(null);
    // In-app browsers (Instagram, Telegram, Google app) often have no mediaDevices or deny it without asking.
    const stream = await navigator.mediaDevices?.getUserMedia({ audio: true }).catch((e: DOMException) => e.name);
    if (!(stream instanceof MediaStream)) {
      setError(MIC_ERRORS[stream ?? ""] ?? MIC_ERRORS.NotAllowedError);
      return setState("ended");
    }
    const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws/public/${slug}/voice`);
    ws.binaryType = "arraybuffer";
    ws.onopen = () => setState("ready");
    ws.onmessage = ({ data }) => {
      if (data instanceof ArrayBuffer) {
        const context = speaker.current!;
        return void context
          .decodeAudioData(data)
          .then((buffer) => {
            const source = context.createBufferSource();
            source.buffer = buffer;
            source.connect(context.destination);
            source.start();
          })
          .catch(() => setError("Не удалось воспроизвести ответ"));
      }
      const message = JSON.parse(data);
      if (message.error) {
        setError(message.error);
        return setState("ready");
      }
      setError(null);
      setState("ready"); // the audio may never come: synthesis is a remote service
      setLines((current) => [...current, { role: "user", content: message.user }, { role: "assistant", content: message.reply }]);
    };
    ws.onclose = (event) => {
      stream.getTracks().forEach((track) => track.stop());
      if (event.code >= 4000) setError(event.reason);
      setState("ended");
      void queryClient.invalidateQueries({ queryKey: ["public", slug] });
    };
    recorder.current = new MediaRecorder(stream);
    recorder.current.ondataavailable = ({ data }) => ws.readyState === WebSocket.OPEN && ws.send(data);
    socket.current = ws;
  }

  function talk(start: boolean) {
    if (start && state === "ready") {
      recorder.current?.start();
      setState("recording");
    } else if (!start && state === "recording") {
      recorder.current?.stop();
      setState("thinking");
    }
  }

  return { state, lines, error, call, talk, hangUp: () => socket.current?.close() };
}

export function VoiceCall({ voice }: { voice: ReturnType<typeof useVoiceCall> }) {
  const { state, lines, error, talk } = voice;
  return (
    <>
      <ol aria-live="polite">
        <li className="assistant">Здравствуйте! Я AI-администратор. Нажмите и удерживайте кнопку, задайте вопрос и отпустите.</li>
        {lines.map((line, index) => (
          <li key={index} className={line.role}>
            {line.content}
          </li>
        ))}
      </ol>
      {error && <p className="err">{error}</p>}
      <footer>
        <Suspense fallback={<div className="call-orb" />}>
          <Orb state={state} />
        </Suspense>
        <button
          className={`btn primary wide talk ${state}`}
          disabled={state !== "ready" && state !== "recording"}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            talk(true);
          }}
          onPointerUp={() => talk(false)}
          onPointerCancel={() => talk(false)}
          onContextMenu={(e) => e.preventDefault()}
        >
          {LABELS[state]}
        </button>
      </footer>
    </>
  );
}
