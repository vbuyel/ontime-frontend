import { useState, type CSSProperties } from 'react'
import { copy, money } from '@/features/landing/copy.ts'
import { Slot } from '@/features/landing/sections/Slot.tsx'

const BASE_PRICE = 45
const MASTER_PRICE = 9
const SERVICE_PRICE = 1.5

type CalcSliderProps = {
  label: string
  value: number
  max: number
  onChange: (value: number) => void
}

function CalcSlider({ label, value, max, onChange }: CalcSliderProps) {
  return (
    <>
      <label>
        <span>
          <span>{label}</span>:
        </span>{' '}
        <b>{value}</b>
      </label>
      <input
        type="range"
        min={1}
        max={max}
        value={value}
        onChange={(event) => onChange(+event.target.value)}
        aria-label={label}
      />
    </>
  )
}

function PricingCalc() {
  const [masters, setMasters] = useState(5)
  const [services, setServices] = useState(20)
  const total = BASE_PRICE + MASTER_PRICE * masters + SERVICE_PRICE * services
  return (
    <div className="landing-calc">
      <CalcSlider label={copy.cm} value={masters} max={30} onChange={setMasters} />
      <CalcSlider label={copy.cs} value={services} max={100} onChange={setServices} />
      <span>{copy.ct}</span> <strong>{money(total)}</strong>
      <span>{copy.mo}</span>
    </div>
  )
}

type PriceLine = { label: string; price: string }

function PriceList({ lines }: { lines: readonly PriceLine[] }) {
  return (
    <ul>
      {lines.map(({ label, price }) => (
        <li key={label}>
          <span>{label}</span>
          <b>{price}</b>
        </li>
      ))}
    </ul>
  )
}

const ORGANIZATION_LINES: readonly PriceLine[] = [
  { label: copy.pb, price: `${BASE_PRICE} BYN` },
  { label: copy.pm, price: `${MASTER_PRICE} BYN` },
  { label: copy.ps, price: `${SERVICE_PRICE} BYN` },
]

const ORB_STYLE = { '--s': '110px', margin: '18px auto 0' } as CSSProperties

function OrganizationCard() {
  return (
    <div className="landing-pc">
      <h3>{copy.po}</h3>
      <PriceList lines={ORGANIZATION_LINES} />
      <Slot k="1" h=".6" style={ORB_STYLE} />
      <PricingCalc />
    </div>
  )
}

type NoteCardProps = { title: string; text: string; line: PriceLine }

function NoteCard({ title, text, line }: NoteCardProps) {
  return (
    <div className="landing-pc">
      <h3>{title}</h3>
      <p style={{ marginTop: 12 }}>{text}</p>
      <PriceList lines={[line]} />
    </div>
  )
}

export function Pricing() {
  return (
    <section id="price" className="landing-section landing-band">
      <div className="landing-w">
        <div className="landing-hd">
          <h2>{copy.ph2}</h2>
          <p>{copy.pp}</p>
        </div>
        <div className="landing-pr">
          <OrganizationCard />
          <NoteCard title={copy.pcl} text={copy.pcd} line={{ label: copy.pc1, price: copy.pc1v }} />
          <NoteCard title={copy.pai} text={copy.pad} line={{ label: copy.pa1, price: '29.97 BYN' }} />
        </div>
      </div>
    </section>
  )
}
