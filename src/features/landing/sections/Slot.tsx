import type { CSSProperties } from 'react'

type SlotProps = {
  /** The orb's size factor in this slot. */
  k: string
  /** The orb's height factor in this slot. */
  h: string
  style?: CSSProperties
}

/** An empty box the 3D orb is drawn into (see OrbCanvas). */
export function Slot({ k, h, style }: SlotProps) {
  return <div className="landing-slot" data-k={k} data-h={h} style={style} />
}
