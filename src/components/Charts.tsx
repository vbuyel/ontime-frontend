export type Point = { label: string; value: number };
export type Slice = { label: string; value: number; color: string };

const W = 600;
const H = 200;
const PAD = 8;

/** Area chart in plain SVG: the brand has two colours, so a chart library would only add weight. `points` must not be empty. */
export function LineChart({ points, format }: { points: Point[]; format: (value: number) => string }) {
  const max = Math.max(...points.map((point) => point.value), 1);
  const x = (i: number) => PAD + (points.length < 2 ? (W - 2 * PAD) / 2 : (i * (W - 2 * PAD)) / (points.length - 1));
  const y = (value: number) => H - PAD - (value / max) * (H - 2 * PAD);
  const line = points.map((point, i) => `${i ? "L" : "M"}${x(i)} ${y(point.value)}`).join("");

  return (
    <figure className="chart">
      <small>максимум {format(max)}</small>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="График">
        {[0, 0.5, 1].map((share) => (
          <line key={share} x1={0} x2={W} y1={y(max * share)} y2={y(max * share)} />
        ))}
        <path className="area" d={`${line}L${x(points.length - 1)} ${H - PAD}L${x(0)} ${H - PAD}Z`} />
        <path className="line" d={line} vectorEffect="non-scaling-stroke" />
        {points.map((point, i) => (
          <circle key={i} cx={x(i)} cy={y(point.value)} r={4}>
            <title>{`${point.label}: ${format(point.value)}`}</title>
          </circle>
        ))}
      </svg>
      <figcaption>
        <span>{points[0].label}</span>
        <span>{points[points.length - 1].label}</span>
      </figcaption>
    </figure>
  );
}

/** Ring chart: one `stroke-dasharray` arc per slice on a circle whose circumference is 100. */
export function Donut({ slices, format }: { slices: Slice[]; format: (value: number) => string }) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0) || 1;
  let offset = 25; // start at 12 o'clock

  return (
    <div className="donut">
      <svg viewBox="0 0 42 42" role="img" aria-label="Диаграмма">
        <circle cx={21} cy={21} r={15.9155} fill="none" stroke="var(--tp)" strokeWidth={6} />
        {slices.map((slice) => {
          const share = (slice.value / total) * 100;
          const arc = (
            <circle key={slice.label} cx={21} cy={21} r={15.9155} fill="none" stroke={slice.color} strokeWidth={6} strokeDasharray={`${share} ${100 - share}`} strokeDashoffset={offset} />
          );
          offset -= share;
          return arc;
        })}
      </svg>
      <ul>
        {slices.map((slice) => (
          <li key={slice.label}>
            <i style={{ background: slice.color }} />
            {slice.label}
            <b>{format(slice.value)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}