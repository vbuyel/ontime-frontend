import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { copy, money } from '@/features/landing/copy.ts'

type DemoState = {
  sv: number | null
  m: number | null
  d: number
  tm: string | null
  nm: string
  em: string
  sent: boolean
  conf: boolean
}

const initial: DemoState = {
  sv: null,
  m: null,
  d: 0,
  tm: null,
  nm: '',
  em: '',
  sent: false,
  conf: false,
}

const prices = [75, 180, 60]
const mins = [40, 90, 30]
const times = ['10:00', '11:30', '14:00', '16:30']
const slotMeta = [
  [0.35, 0.9],
  [0.6, 1.2],
  [0.8, 1],
  [0.2, 0.7],
] as const

function days(): string[] {
  return [...Array(5)].map((_, i) => {
    const d = new Date(2026, 9, 8 + i)
    return d.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric' })
  })
}

function useMobile() {
  const [mobile, setMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width:860px)').matches : false,
  )
  useEffect(() => {
    const mq = window.matchMedia('(max-width:860px)')
    const sync = () => setMobile(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])
  return mobile
}

export function BookingDemo() {
  const [S, setS] = useState<DemoState>(initial)
  const [panel, setPanel] = useState(0)
  const mobile = useMobile()
  const flowRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLElement>(null)
  const maxXRef = useRef(0)
  const stepsId = useId()

  const layout = useCallback(() => {
    const FL = flowRef.current
    const TK = trackRef.current
    if (!FL || !TK) return
    if (mobile) {
      maxXRef.current = 0
      FL.style.height = 'auto'
      TK.style.transform = 'none'
      return
    }
    const last = TK.lastElementChild as HTMLElement | null
    if (!last) return
    const pl = parseFloat(getComputedStyle(TK).paddingLeft)
    maxXRef.current = Math.max(0, last.offsetLeft + last.offsetWidth + pl - window.innerWidth)
    FL.style.height = `${maxXRef.current + window.innerHeight - 60}px`
  }, [mobile])

  useEffect(() => {
    layout()
    addEventListener('resize', layout)
    return () => removeEventListener('resize', layout)
  }, [layout, S, panel])

  useEffect(() => {
    if (mobile) return
    let raf = 0
    const loop = () => {
      const FL = flowRef.current
      const TK = trackRef.current
      const bi = barRef.current
      if (FL && TK) {
        const maxX = maxXRef.current
        const q = FL.getBoundingClientRect()
        const p = maxX ? Math.min(1, Math.max(0, (60 - q.top) / maxX)) : 0
        TK.style.transform = `translateX(${-p * maxX}px)`
        if (bi) bi.style.width = `${p * 100}%`
        const vw = window.innerWidth
        ;[...TK.children].forEach((n) => {
          const el = n as HTMLElement
          const b = el.getBoundingClientRect()
          const d = Math.abs(b.left + b.width / 2 - vw / 2) / vw
          el.style.opacity = String(1 - Math.min(0.55, d * 0.8))
        })
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [mobile])

  function goPanel(i: number) {
    setPanel(i)
    if (mobile && flowRef.current) {
      const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches
      flowRef.current.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
      return
    }
    const FL = flowRef.current
    if (!FL) return
    window.scrollTo({
      top: FL.offsetTop - 60 + (maxXRef.current * i) / 3,
      behavior: 'smooth',
    })
  }

  const dayLabels = days()
  const sum = (
    <div className="landing-sum">
      <span>
        <b>{S.sv ? copy[`sv${S.sv}` as 'sv1'] : '—'}</b> · {copy.mst}: {S.m ? copy[`m${S.m}` as 'm1'] : '—'}
      </span>
      <span>
        {dayLabels[S.d]} · {S.tm || '—'}
      </span>
    </div>
  )

  const panels = [0, 1, 2, 3].map((i) => {
    let body: ReactNode = null
    if (i === 0) {
      body = (
        <div className="landing-opts">
          {[1, 2, 3].map((n) => (
            <button
              key={n}
              type="button"
              className={`landing-opt${S.sv === n ? ' sel' : ''}`}
              onClick={() => {
                setS((s) => ({ ...s, sv: n }))
                goPanel(1)
              }}
            >
              <span className="landing-opt__ph">{copy.ph}</span>
              <span>
                {copy[`sv${n}` as 'sv1']}
                <small>
                  {mins[n - 1]} {copy.min} · {money(prices[n - 1])}
                </small>
              </span>
            </button>
          ))}
        </div>
      )
    } else if (i === 1) {
      body = (
        <>
          <div className="landing-lbl">{copy.mst}</div>
          <div className="landing-chips">
            {[1, 2, 3].map((n) => (
              <button
                key={n}
                type="button"
                className={`landing-chip${S.m === n ? ' sel' : ''}`}
                onClick={() => setS((s) => ({ ...s, m: n }))}
              >
                {copy[`m${n}` as 'm1']}
              </button>
            ))}
          </div>
          <div className="landing-lbl">{copy.day}</div>
          <div className="landing-chips">
            {dayLabels.map((d, n) => (
              <button
                key={d}
                type="button"
                className={`landing-chip${S.d === n ? ' sel' : ''}`}
                onClick={() => setS((s) => ({ ...s, d: n }))}
              >
                {d}
              </button>
            ))}
          </div>
          <div className="landing-lbl">{copy.tm}</div>
          <div className="landing-chips" style={{ marginBottom: 0 }}>
            {times.map((x) => (
              <button
                key={x}
                type="button"
                className={`landing-chip${S.tm === x ? ' sel' : ''}`}
                onClick={() => setS((s) => ({ ...s, tm: x }))}
              >
                {x}
              </button>
            ))}
          </div>
        </>
      )
    } else if (i === 2) {
      body = (
        <>
          {sum}
          <label className="landing-lbl" htmlFor="landing-nm">
            {copy.nm}
          </label>
          <input
            id="landing-nm"
            value={S.nm}
            autoComplete="given-name"
            onChange={(e) => setS((s) => ({ ...s, nm: e.target.value }))}
          />
          <label className="landing-lbl" htmlFor="landing-em">
            {copy.em}
          </label>
          <input
            id="landing-em"
            type="email"
            value={S.em}
            autoComplete="email"
            onChange={(e) => setS((s) => ({ ...s, em: e.target.value }))}
          />
          <button
            type="button"
            className="landing-btn landing-btn--k"
            disabled={!(S.sv && S.m && S.tm)}
            onClick={() => {
              setS((s) => ({ ...s, sent: true }))
              goPanel(3)
            }}
          >
            {copy.send}
          </button>
        </>
      )
    } else {
      body = S.sent ? (
        <>
          {sum}
          <span className={`landing-badge${S.conf ? ' ok' : ''}`}>● {S.conf ? copy.okb : copy.wait}</span>
          {S.conf ? (
            <>
              <div className="landing-via">
                <span>Telegram</span>
                <span>Email</span>
                <span>Google Calendar</span>
              </div>
              <p className="landing-lbl">{copy.notif}</p>
            </>
          ) : (
            <div className="landing-salon">
              <span>
                {copy.sal}: {copy[`sv${S.sv!}` as 'sv1']}, {S.tm}
              </span>
              <button type="button" className="landing-btn landing-btn--k" onClick={() => setS((s) => ({ ...s, conf: true }))}>
                {copy.conf}
              </button>
            </div>
          )}
          <p style={{ marginTop: 18 }}>
            <button
              type="button"
              className="landing-btn"
              onClick={() => {
                setS(initial)
                goPanel(0)
              }}
            >
              {copy.again}
            </button>
          </p>
        </>
      ) : (
        <p>{copy.pend}</p>
      )
    }

    const qKey = `q${i + 1}` as 'q1'
    const sKey = `s${i + 1}d` as 's1d'
    return (
      <div key={i} className={`landing-pn${mobile && panel === i ? ' active' : ''}`}>
        <div className="landing-ph0">
          <div className="landing-slot" data-h={slotMeta[i][0]} data-k={slotMeta[i][1]} />
          <div>
            <h3>{copy[qKey]}</h3>
            <p>{copy[sKey]}</p>
          </div>
        </div>
        <div className="landing-card">{body}</div>
      </div>
    )
  })

  const stepDisabled = (i: number) => {
    if (i === 1) return !S.sv
    if (i === 2) return !(S.sv && S.m && S.tm)
    if (i === 3) return !S.sent
    return false
  }

  return (
    <section id="flow" className="landing-section landing-band" ref={flowRef}>
      <div className="landing-pin">
        <div className="landing-w" style={{ width: '100%' }}>
          <div className="landing-hd">
            <h2>{copy.fh}</h2>
            <p>{copy.fp}</p>
          </div>
        </div>
        <div className="landing-flow-steps" aria-label="Шаги записи" id={stepsId}>
          {[copy.step1, copy.step2, copy.step3, copy.step4].map((label, i) => (
            <button
              key={label}
              type="button"
              data-panel={i}
              disabled={stepDisabled(i)}
              aria-current={panel === i ? 'step' : undefined}
              onClick={() => goPanel(i)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="landing-track" ref={trackRef}>
          {panels}
        </div>
        <div className="landing-flow-actions">
          <button
            type="button"
            className="landing-btn"
            hidden={panel === 0}
            onClick={() => goPanel(Math.max(0, panel - 1))}
          >
            {copy.flowBack}
          </button>
          <button
            type="button"
            className="landing-btn landing-btn--k"
            hidden={panel >= 2}
            disabled={panel === 0 ? !S.sv : !(S.m && S.tm)}
            onClick={() => goPanel(Math.min(3, panel + 1))}
          >
            {copy.flowNext}
          </button>
        </div>
        <div className="landing-bar">
          <i ref={barRef} />
        </div>
      </div>
    </section>
  )
}
