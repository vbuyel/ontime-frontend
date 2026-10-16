import { useId, useState, type ReactNode, type RefObject } from 'react'
import { copy } from '@/features/landing/copy.ts'
import { ContactStep, ScheduleStep, ServiceStep, StatusStep } from '@/features/landing/demo/steps.tsx'
import {
  days,
  initial,
  slotMeta,
  stepDisabled,
  type DemoState,
  type StepProps,
} from '@/features/landing/demo/state.ts'
import { useFlowScroll } from '@/features/landing/demo/useFlowScroll.ts'
import { useMobile } from '@/features/landing/demo/useMobile.ts'
import { Slot } from '@/features/landing/sections/Slot.tsx'

type PanelProps = {
  index: number
  active: boolean
  children: ReactNode
}

function Panel({ index, active, children }: PanelProps) {
  const [slotH, slotK] = slotMeta[index] ?? slotMeta[0]
  const title = copy[`q${index + 1}` as 'q1']
  const hint = copy[`s${index + 1}d` as 's1d']
  return (
    <div className={`landing-pn${active ? ' active' : ''}`}>
      <div className="landing-ph0">
        <Slot h={String(slotH)} k={String(slotK)} />
        <div>
          <h3>{title}</h3>
          <p>{hint}</p>
        </div>
      </div>
      <div className="landing-card">{children}</div>
    </div>
  )
}

type PanelsProps = StepProps & { dayLabels: string[]; shown: number | null }

function Panels(props: PanelsProps) {
  const { shown } = props
  return (
    <>
      <Panel index={0} active={shown === 0}>
        <ServiceStep {...props} />
      </Panel>
      <Panel index={1} active={shown === 1}>
        <ScheduleStep {...props} />
      </Panel>
      <Panel index={2} active={shown === 2}>
        <ContactStep {...props} />
      </Panel>
      <Panel index={3} active={shown === 3}>
        <StatusStep {...props} />
      </Panel>
    </>
  )
}

const STEP_LABELS = [copy.step1, copy.step2, copy.step3, copy.step4]

type StepsNavProps = {
  S: DemoState
  panel: number
  id: string
  onGo: (index: number) => void
}

function StepsNav({ S, panel, id, onGo }: StepsNavProps) {
  return (
    <div className="landing-flow-steps" aria-label="Шаги записи" id={id}>
      {STEP_LABELS.map((label, i) => (
        <button
          key={label}
          type="button"
          data-panel={i}
          disabled={stepDisabled(S, i)}
          aria-current={panel === i ? 'step' : undefined}
          onClick={() => onGo(i)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

function FlowActions({ S, panel, onGo }: Omit<StepsNavProps, 'id'>) {
  return (
    <div className="landing-flow-actions">
      <button type="button" className="landing-btn" hidden={panel === 0} onClick={() => onGo(Math.max(0, panel - 1))}>
        {copy.flowBack}
      </button>
      <button
        type="button"
        className="landing-btn landing-btn--k"
        hidden={panel >= 2}
        disabled={panel === 0 ? !S.sv : !(S.m && S.tm)}
        onClick={() => onGo(Math.min(3, panel + 1))}
      >
        {copy.flowNext}
      </button>
    </div>
  )
}

function FlowHeading() {
  return (
    <div className="landing-w" style={{ width: '100%' }}>
      <div className="landing-hd">
        <h2>{copy.fh}</h2>
        <p>{copy.fp}</p>
      </div>
    </div>
  )
}

function ProgressBar({ barRef }: { barRef: RefObject<HTMLElement | null> }) {
  return (
    <div className="landing-bar">
      <i ref={barRef} />
    </div>
  )
}

export function BookingDemo() {
  const [S, setS] = useState<DemoState>(initial)
  const [panel, setPanel] = useState(0)
  const mobile = useMobile()
  const stepsId = useId()
  const flow = useFlowScroll(mobile, S, [panel, setPanel])
  return (
    <section id="flow" className="landing-section landing-band" ref={flow.flowRef}>
      <div className="landing-pin">
        <FlowHeading />
        <StepsNav S={S} panel={panel} id={stepsId} onGo={flow.goPanel} />
        <div className="landing-track" ref={flow.trackRef}>
          <Panels S={S} setS={setS} goPanel={flow.goPanel} dayLabels={days()} shown={mobile ? panel : null} />
        </div>
        <FlowActions S={S} panel={panel} onGo={flow.goPanel} />
        <ProgressBar barRef={flow.barRef} />
      </div>
    </section>
  )
}
