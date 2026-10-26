/** Plain names for the backend's template variables; an unknown variable keeps its key. */
const LABELS: Record<string, string> = {
  "client.name": "Имя клиента",
  "client.phone": "Телефон клиента",
  "client.email": "Email клиента",
  "record.date": "Дата записи",
  "record.time": "Время записи",
  "record.confirm_by": "Ответить до",
  "service.title": "Услуга",
  "master.name": "Мастер",
  cancel_link: "Ссылка для отмены и переноса",
  "org.name": "Название организации",
  booking_link: "Ссылка на запись",
  "event.title": "Название события",
  "event.date": "Дата события",
  "event.time": "Время события",
  "message.text": "Текст сообщения",
  reply: "Ответ AI-администратора",
};
const KEYS = Object.fromEntries(Object.entries(LABELS).map(([key, label]) => [label, key]));

export const label = (key: string) => LABELS[key] ?? key;

/** A stored template `{{client.name}}` as the owner reads it, `{{Имя клиента}}`, and back. */
export const toLabels = (text: string) => text.replace(/\{\{([^}]+)\}\}/g, (token, key) => (key in LABELS ? `{{${LABELS[key]}}}` : token));
export const toKeys = (text: string) => text.replace(/\{\{([^}]+)\}\}/g, (token, name) => (name in KEYS ? `{{${KEYS[name]}}}` : token));

/** «Данные»: variables to drag onto a text field (the browser inserts the dropped text) or click to insert. */
export function FieldPicker({ variables, onPick }: { variables: string[]; onPick: (token: string) => void }) {
  return (
    <section>
      <h4>Данные</h4>
      <p className="hint">Перетащите в текст или нажмите, чтобы вставить.</p>
      <div className="chips">
        {variables.map((name) => {
          const token = `{{${label(name)}}}`;
          return (
            <button
              key={name}
              type="button"
              className="chip"
              draggable
              onDragStart={(e) => e.dataTransfer.setData("text/plain", token)}
              onClick={() => onPick(token)}
            >
              {label(name)}
            </button>
          );
        })}
      </div>
    </section>
  );
}
