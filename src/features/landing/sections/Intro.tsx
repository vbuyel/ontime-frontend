import type { CSSProperties } from 'react'

const PANELS = [0, 1, 2, 3]

/** The opening overlay: four panels slide away from the logo. */
export function Intro({ go }: { go: boolean }) {
  return (
    <div className={`landing-intro${go ? ' go' : ''}`} aria-hidden="true">
      {PANELS.map((index) => (
        <div key={index} className="p" style={{ '--i': index } as CSSProperties}>
          <span />
        </div>
      ))}
      <div className="lg">
        <div className="landing-logo">
          On<b>Time</b>
        </div>
      </div>
    </div>
  )
}
