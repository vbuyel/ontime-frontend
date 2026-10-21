/** «Данные»: variables to drag onto a text field (the browser inserts the dropped text) or click to insert. */
export function FieldPicker({ variables, onPick }: { variables: string[]; onPick: (token: string) => void }) {
  return (
    <section>
      <h4>Данные</h4>
      <p className="hint">Перетащите в текст или нажмите, чтобы вставить.</p>
      <div className="chips">
        {variables.map((name) => {
          const token = `{{${name}}}`;
          return (
            <button
              key={name}
              type="button"
              className="chip"
              draggable
              onDragStart={(e) => e.dataTransfer.setData("text/plain", token)}
              onClick={() => onPick(token)}
            >
              {name}
            </button>
          );
        })}
      </div>
    </section>
  );
}
