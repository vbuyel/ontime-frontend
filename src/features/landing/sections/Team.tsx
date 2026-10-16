import type { CSSProperties } from 'react'
import { copy } from '@/features/landing/copy.ts'
import { Slot } from '@/features/landing/sections/Slot.tsx'

const FOUNDERS = [
  { name: copy.t1, photo: '/team/vladislav.jpg' },
  { name: copy.t2, photo: '/team/mikhail.jpg' },
]

const ORB_STYLE = { '--s': '200px' } as CSSProperties

function Founder({ name, photo }: { name: string; photo: string }) {
  return (
    <div>
      <img className="ph" src={photo} alt={name} width={300} height={300} />
      <h3>{name}</h3>
      <p>{copy.tr}</p>
    </div>
  )
}

export function Team() {
  return (
    <section id="team" className="landing-section">
      <div className="landing-w">
        <div className="landing-hd">
          <h2>{copy.th}</h2>
        </div>
        <div className="landing-tm">
          {FOUNDERS.map((founder) => (
            <Founder key={founder.name} {...founder} />
          ))}
          <Slot k=".7" h=".4" style={ORB_STYLE} />
        </div>
      </div>
    </section>
  )
}
