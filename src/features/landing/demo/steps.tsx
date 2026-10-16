import { copy, money } from '@/features/landing/copy.ts'
import { Chips } from '@/features/landing/demo/Chips.tsx'
import {
  CHOICES,
  initial,
  isComplete,
  masterName,
  mins,
  prices,
  serviceName,
  times,
  type DemoState,
  type StepProps,
} from '@/features/landing/demo/state.ts'

const DAY_INDEXES = [0, 1, 2, 3, 4]

function Summary({ S, dayLabels }: { S: DemoState; dayLabels: string[] }) {
  return (
    <div className="landing-sum">
      <span>
        <b>{S.sv ? serviceName(S.sv) : '—'}</b> · {copy.mst}: {S.m ? masterName(S.m) : '—'}
      </span>
      <span>
        {dayLabels[S.d]} · {S.tm || '—'}
      </span>
    </div>
  )
}

function ServiceOption({ n, S, setS, goPanel }: StepProps & { n: number }) {
  const pick = () => {
    setS((current) => ({ ...current, sv: n }))
    goPanel(1)
  }
  return (
    <button type="button" className={`landing-opt${S.sv === n ? ' sel' : ''}`} onClick={pick}>
      <span className="landing-opt__ph">{copy.ph}</span>
      <span>
        {serviceName(n)}
        <small>
          {mins[n - 1]} {copy.min} · {money(prices[n - 1])}
        </small>
      </span>
    </button>
  )
}

export function ServiceStep(props: StepProps) {
  return (
    <div className="landing-opts">
      {CHOICES.map((n) => (
        <ServiceOption key={n} n={n} {...props} />
      ))}
    </div>
  )
}

export function ScheduleStep({ S, setS, dayLabels }: StepProps & { dayLabels: string[] }) {
  const patch = (change: Partial<DemoState>) => setS((current) => ({ ...current, ...change }))
  return (
    <>
      <Chips label={copy.mst} items={CHOICES} selected={S.m} text={masterName} onPick={(m) => patch({ m })} />
      <Chips
        label={copy.day}
        items={DAY_INDEXES}
        selected={S.d}
        text={(n) => dayLabels[n] ?? ''}
        onPick={(d) => patch({ d })}
      />
      <Chips label={copy.tm} items={times} selected={S.tm} text={String} onPick={(tm) => patch({ tm })} flush />
    </>
  )
}

type TextInputProps = {
  id: string
  label: string
  value: string
  type?: string
  autoComplete: string
  onChange: (value: string) => void
}

function TextInput({ id, label, value, type, autoComplete, onChange }: TextInputProps) {
  return (
    <>
      <label className="landing-lbl" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        autoComplete={autoComplete}
        onChange={(event) => onChange(event.target.value)}
      />
    </>
  )
}

function NameInput({ S, setS }: Pick<StepProps, 'S' | 'setS'>) {
  const onChange = (nm: string) => setS((current) => ({ ...current, nm }))
  return <TextInput id="landing-nm" label={copy.nm} value={S.nm} autoComplete="given-name" onChange={onChange} />
}

function EmailInput({ S, setS }: Pick<StepProps, 'S' | 'setS'>) {
  const onChange = (em: string) => setS((current) => ({ ...current, em }))
  return (
    <TextInput id="landing-em" label={copy.em} type="email" value={S.em} autoComplete="email" onChange={onChange} />
  )
}

function ContactFields(props: Pick<StepProps, 'S' | 'setS'>) {
  return (
    <>
      <NameInput {...props} />
      <EmailInput {...props} />
    </>
  )
}

export function ContactStep({ S, setS, goPanel, dayLabels }: StepProps & { dayLabels: string[] }) {
  const send = () => {
    setS((current) => ({ ...current, sent: true }))
    goPanel(3)
  }
  return (
    <>
      <Summary S={S} dayLabels={dayLabels} />
      <ContactFields S={S} setS={setS} />
      <button type="button" className="landing-btn landing-btn--k" disabled={!isComplete(S)} onClick={send}>
        {copy.send}
      </button>
    </>
  )
}

function Delivered() {
  return (
    <>
      <div className="landing-via">
        <span>Telegram</span>
        <span>Email</span>
        <span>Google Calendar</span>
      </div>
      <p className="landing-lbl">{copy.notif}</p>
    </>
  )
}

function SalonRequest({ S, setS }: Pick<StepProps, 'S' | 'setS'>) {
  return (
    <div className="landing-salon">
      <span>
        {copy.sal}: {serviceName(S.sv ?? 1)}, {S.tm}
      </span>
      <button
        type="button"
        className="landing-btn landing-btn--k"
        onClick={() => setS((current) => ({ ...current, conf: true }))}
      >
        {copy.conf}
      </button>
    </div>
  )
}

function Restart({ setS, goPanel }: Pick<StepProps, 'setS' | 'goPanel'>) {
  const restart = () => {
    setS(initial)
    goPanel(0)
  }
  return (
    <p style={{ marginTop: 18 }}>
      <button type="button" className="landing-btn" onClick={restart}>
        {copy.again}
      </button>
    </p>
  )
}

export function StatusStep({ S, setS, goPanel, dayLabels }: StepProps & { dayLabels: string[] }) {
  if (!S.sent) return <p>{copy.pend}</p>
  return (
    <>
      <Summary S={S} dayLabels={dayLabels} />
      <span className={`landing-badge${S.conf ? ' ok' : ''}`}>● {S.conf ? copy.okb : copy.wait}</span>
      {S.conf ? <Delivered /> : <SalonRequest S={S} setS={setS} />}
      <Restart setS={setS} goPanel={goPanel} />
    </>
  )
}
