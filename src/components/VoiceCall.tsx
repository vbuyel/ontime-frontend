import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

type Line = { role: "user" | "assistant"; content: string };
export type State = "connecting" | "ready" | "recording" | "thinking" | "ended";

export const LABELS: Record<State, string> = {
  connecting: "Соединяю…",
  ready: "Удерживайте шар и говорите",
  recording: "Говорите… отпустите, чтобы отправить",
  thinking: "AI-администратор отвечает…",
  ended: "Звонок завершён",
};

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
  const microphone = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const speaker = useRef<AudioContext | null>(null);
  // false once hung up, so a call still waiting for the microphone does not connect afterwards
  const live = useRef(false);
  useEffect(() => hangUp, []);

  /** Turns the microphone off at once, even mid-connect. */
  function hangUp() {
    live.current = false;
    microphone.current?.getTracks().forEach((track) => track.stop());
    microphone.current = null;
    socket.current?.close();
    socket.current = null;
    setState("ended");
  }

  /** Must run inside a click handler. */
  async function call() {
    // Created inside the click, so browsers let it play replies that arrive seconds later.
    speaker.current ??= new AudioContext();
    void speaker.current.resume();
    setState("connecting");
    setLines([]);
    setError(null);
    live.current = true;
    // In-app browsers (Instagram, Telegram, Google app) often have no mediaDevices or deny it without asking.
    const stream = await navigator.mediaDevices?.getUserMedia({ audio: true }).catch((e: DOMException) => e.name);
    if (!(stream instanceof MediaStream)) {
      setError(MIC_ERRORS[stream ?? ""] ?? MIC_ERRORS.NotAllowedError);
      return setState("ended");
    }
    if (!live.current) return stream.getTracks().forEach((track) => track.stop());
    microphone.current = stream;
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

  return { state, lines, error, call, talk, hangUp };
}
