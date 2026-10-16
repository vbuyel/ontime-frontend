import type { ReactNode } from 'react'
import { copy } from '@/features/landing/copy.ts'
import { Slot } from '@/features/landing/sections/Slot.tsx'

type FeatureRowProps = {
  className: string
  k: string
  h: string
  title: string
  children: ReactNode
}

function FeatureRow({ className, k, h, title, children }: FeatureRowProps) {
  return (
    <div className={className}>
      <Slot k={k} h={h} />
      <div>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  )
}

const TEXT_FEATURES = [
  { className: 'landing-fr', k: '.5', h: '.3', title: copy.e1, text: copy.e1d },
  { className: 'landing-fr flip', k: '1.3', h: '.75', title: copy.e2, text: copy.e2d },
  { className: 'landing-fr', k: '.8', h: '.5', title: copy.e3, text: copy.e3d },
  { className: 'landing-fr dk flip', k: '1.7', h: '.9', title: copy.ah, text: copy.ap },
]

const NUMBERS = [
  { value: '24', label: copy.a1 },
  { value: '5 520 BYN', label: copy.a2 },
  { value: '+7', label: copy.a3 },
  { value: '82%', label: copy.a4 },
]

function Numbers() {
  return (
    <div className="landing-an">
      {NUMBERS.map(({ value, label }) => (
        <div key={label}>
          <b>{value}</b>
          <small>{label}</small>
        </div>
      ))}
    </div>
  )
}

export function Features() {
  return (
    <section id="feat" className="landing-section">
      <div className="landing-w">
        <div className="landing-hd">
          <h2>{copy.eh}</h2>
        </div>
        {TEXT_FEATURES.map(({ text, ...row }) => (
          <FeatureRow key={row.title} {...row}>
            <p>{text}</p>
          </FeatureRow>
        ))}
        <FeatureRow className="landing-fr" k=".35" h=".15" title={copy.anh}>
          <Numbers />
        </FeatureRow>
      </div>
    </section>
  )
}
