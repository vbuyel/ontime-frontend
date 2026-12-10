import { useState } from "react";
import { dayOf } from "../../format";

/**
 * MOCK: the trial period has no backend yet. The start date lives in this browser's localStorage only,
 * so it is per browser and can be reset. Replace `read`/`start`/`reset` with API calls when the backend appears.
 */
const KEY = "ontime.trial.started";
const TRIAL_DAYS = 14;
const DAY = 86_400_000;

const read = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null; // storage can be blocked
  }
};
const write = (value: string | null) => {
  try {
    if (value) localStorage.setItem(KEY, value);
    else localStorage.removeItem(KEY);
  } catch {
    /* nothing to do */
  }
};

export function Billing() {
  const [started, setStarted] = useState(read);
  const start = () => {
    const now = new Date().toISOString();
    write(now);
    setStarted(now);
  };
  const reset = () => (write(null), setStarted(null));

  const ends = started ? new Date(new Date(started).getTime() + TRIAL_DAYS * DAY) : null;
  const left = ends ? Math.max(0, Math.ceil((ends.getTime() - Date.now()) / DAY)) : TRIAL_DAYS;
  const over = ends !== null && ends.getTime() <= Date.now();

  return (
    <>
      <h1>Тариф</h1>
      <p className="hint">Пробный период: все возможности OnTime бесплатно в течение {TRIAL_DAYS} дней, без привязки карты.</p>
      <section className="card trial">
        {!started && (
          <>
            <h2>Попробуйте OnTime бесплатно</h2>
            <ul className="perks">
              <li>Онлайн-запись и страница бизнеса</li>
              <li>AI-администратор и сценарии</li>
              <li>CRM клиентов и аналитика</li>
            </ul>
            <button className="btn primary" onClick={start}>
              Начать пробный период
            </button>
          </>
        )}
        {started && ends && (
          <>
            <h2>
              {over ? "Пробный период закончился" : "Пробный период идёт"} <span className={`badge ${over ? "" : "ok"}`}>{over ? "Завершён" : "Активен"}</span>
            </h2>
            <p>
              {over ? "Завершился" : "Действует до"} {dayOf(ends.toISOString())}
              {!over && ` · осталось ${left} дн.`}
            </p>
            <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={TRIAL_DAYS} aria-valuenow={TRIAL_DAYS - left} aria-label="Прошло дней пробного периода">
              <i style={{ width: `${((TRIAL_DAYS - left) / TRIAL_DAYS) * 100}%` }} />
            </div>
            <div className="actions">
              <button className="btn primary" disabled>
                Выбрать тариф — скоро
              </button>
              <button className="btn" onClick={reset}>
                Сбросить (для теста)
              </button>
            </div>
          </>
        )}
      </section>
    </>
  );
}