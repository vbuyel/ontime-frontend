import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { copy, money } from '@/features/landing/copy.ts'
import { BookingDemo } from '@/features/landing/demo.tsx'
import '@/features/landing/landing.css'

const OrbCanvas = lazy(() =>
  import('@/features/landing/OrbCanvas.tsx').then((m) => ({ default: m.OrbCanvas })),
)

function useReveal() {
  useEffect(() => {
    const nodes = document.querySelectorAll(
      '#feat .landing-hd, #feat .landing-fr:not(.dk), #feat .landing-fr.dk, #price .landing-hd, #price .landing-pc, #team .landing-hd, #team .landing-tm > div, #signup .landing-hd, #signup .landing-signup-actions',
    )
    const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches
    if (reduce) {
      nodes.forEach((n) => n.classList.add('landing-rv', 'in'))
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('in')
            io.unobserve(e.target)
          }
        })
      },
      { threshold: 0.15 },
    )
    nodes.forEach((n) => {
      n.classList.add('landing-rv')
      io.observe(n)
    })
    return () => io.disconnect()
  }, [])
}

function PricingCalc() {
  const [masters, setMasters] = useState(5)
  const [services, setServices] = useState(20)
  const total = 45 + 9 * masters + 1.5 * services

  return (
    <div className="landing-calc">
      <label>
        <span>
          <span>{copy.cm}</span>:
        </span>{' '}
        <b>{masters}</b>
      </label>
      <input
        type="range"
        min={1}
        max={30}
        value={masters}
        onChange={(e) => setMasters(+e.target.value)}
        aria-label={copy.cm}
      />
      <label>
        <span>
          <span>{copy.cs}</span>:
        </span>{' '}
        <b>{services}</b>
      </label>
      <input
        type="range"
        min={1}
        max={100}
        value={services}
        onChange={(e) => setServices(+e.target.value)}
        aria-label={copy.cs}
      />
      <span>{copy.ct}</span> <strong>{money(total)}</strong>
      <span>{copy.mo}</span>
    </div>
  )
}

export function LandingPage() {
  const [ready, setReady] = useState(false)
  const [introGone, setIntroGone] = useState(false)
  const [introGo, setIntroGo] = useState(false)
  const [lock, setLock] = useState(true)
  const menuRef = useRef<HTMLDetailsElement>(null)
  useReveal()

  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches
    if (reduce || window.matchMedia('(max-width:860px)').matches) {
      setIntroGone(true)
      setLock(false)
      setReady(true)
      return
    }
    const t1 = window.setTimeout(() => setIntroGo(true), 900)
    const t2 = window.setTimeout(() => setReady(true), 1700)
    const t3 = window.setTimeout(() => {
      setLock(false)
      setReady(true)
      setIntroGone(true)
    }, 2700)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      clearTimeout(t3)
    }
  }, [])

  const closeMenu = () => {
    if (menuRef.current) menuRef.current.open = false
  }

  return (
    <div className={`landing${lock ? ' lock' : ''}${ready ? ' ready' : ''}`}>
      <Suspense fallback={null}>
        <OrbCanvas />
      </Suspense>

      {!introGone ? (
        <div className={`landing-intro${introGo ? ' go' : ''}`} aria-hidden="true">
          <div className="p" style={{ '--i': 0 } as CSSProperties}>
            <span>Фото 1</span>
          </div>
          <div className="p" style={{ '--i': 1 } as CSSProperties}>
            <span>Фото 2</span>
          </div>
          <div className="p" style={{ '--i': 2 } as CSSProperties}>
            <span>Фото 3</span>
          </div>
          <div className="p" style={{ '--i': 3 } as CSSProperties}>
            <span>Фото 4</span>
          </div>
          <div className="lg">
            <div className="landing-logo">
              On<b>Time</b>
            </div>
          </div>
        </div>
      ) : null}

      <nav className="landing-nav">
        <div className="landing-w">
          <div className="landing-logo">
            On<b>Time</b>
          </div>
          <a className="l" href="#flow">
            {copy.n1}
          </a>
          <a className="l" href="#feat">
            {copy.n2}
          </a>
          <a className="l" href="#price">
            {copy.n3}
          </a>
          <a className="l" href="#team">
            {copy.n4}
          </a>
          <div className="sp" />
          <Link className="landing-btn landing-btn--k" to="/register/business">
            {copy.cta}
          </Link>
          <details className="landing-mobile-menu" ref={menuRef}>
            <summary aria-label={copy.menu}>
              <span className="landing-menu-icon" aria-hidden="true" />
            </summary>
            <div className="landing-menu-panel">
              <a href="#flow" onClick={closeMenu}>
                {copy.n1}
              </a>
              <a href="#feat" onClick={closeMenu}>
                {copy.n2}
              </a>
              <a href="#price" onClick={closeMenu}>
                {copy.n3}
              </a>
              <a href="#team" onClick={closeMenu}>
                {copy.n4}
              </a>
              <Link to="/catalog" onClick={closeMenu}>
                {copy.catalog}
              </Link>
              <Link to="/login" onClick={closeMenu}>
                {copy.login}
              </Link>
            </div>
          </details>
        </div>
      </nav>

      <header className="landing-hero">
        <div className="landing-w">
          <div className="t">
            <span className="landing-hero-kicker">{copy.heroKicker}</span>
            <h1>{copy.h1}</h1>
            <p>{copy.sub}</p>
            <div className="landing-hero-actions">
              <a className="landing-btn landing-btn--k" href="#flow">
                {copy.try}
              </a>
              <Link className="landing-btn" to="/register/business">
                {copy.cta}
              </Link>
            </div>
          </div>
          <div className="landing-slot" data-k=".9" data-h=".5" />
        </div>
      </header>

      <BookingDemo />

      <section id="feat" className="landing-section">
        <div className="landing-w">
          <div className="landing-hd">
            <h2>{copy.eh}</h2>
          </div>
          <div className="landing-fr">
            <div className="landing-slot" data-k=".5" data-h=".3" />
            <div>
              <h3>{copy.e1}</h3>
              <p>{copy.e1d}</p>
            </div>
          </div>
          <div className="landing-fr flip">
            <div className="landing-slot" data-k="1.3" data-h=".75" />
            <div>
              <h3>{copy.e2}</h3>
              <p>{copy.e2d}</p>
            </div>
          </div>
          <div className="landing-fr">
            <div className="landing-slot" data-k=".8" data-h=".5" />
            <div>
              <h3>{copy.e3}</h3>
              <p>{copy.e3d}</p>
            </div>
          </div>
          <div className="landing-fr dk flip">
            <div className="landing-slot" data-k="1.7" data-h=".9" />
            <div>
              <h3>{copy.ah}</h3>
              <p>{copy.ap}</p>
            </div>
          </div>
          <div className="landing-fr">
            <div className="landing-slot" data-k=".35" data-h=".15" />
            <div>
              <h3>{copy.anh}</h3>
              <div className="landing-an">
                <div>
                  <b>24</b>
                  <small>{copy.a1}</small>
                </div>
                <div>
                  <b>5 520 BYN</b>
                  <small>{copy.a2}</small>
                </div>
                <div>
                  <b>+7</b>
                  <small>{copy.a3}</small>
                </div>
                <div>
                  <b>82%</b>
                  <small>{copy.a4}</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="price" className="landing-section landing-band">
        <div className="landing-w">
          <div className="landing-hd">
            <h2>{copy.ph2}</h2>
            <p>{copy.pp}</p>
          </div>
          <div className="landing-pr">
            <div className="landing-pc">
              <h3>{copy.po}</h3>
              <ul>
                <li>
                  <span>{copy.pb}</span>
                  <b>45 BYN</b>
                </li>
                <li>
                  <span>{copy.pm}</span>
                  <b>9 BYN</b>
                </li>
                <li>
                  <span>{copy.ps}</span>
                  <b>1.5 BYN</b>
                </li>
              </ul>
              <div className="landing-slot" data-k="1" data-h=".6" style={{ '--s': '110px', margin: '18px auto 0' } as CSSProperties} />
              <PricingCalc />
            </div>
            <div className="landing-pc">
              <h3>{copy.pcl}</h3>
              <p style={{ marginTop: 12 }}>{copy.pcd}</p>
              <ul>
                <li>
                  <span>{copy.pc1}</span>
                  <b>{copy.pc1v}</b>
                </li>
              </ul>
            </div>
            <div className="landing-pc">
              <h3>{copy.pai}</h3>
              <p style={{ marginTop: 12 }}>{copy.pad}</p>
              <ul>
                <li>
                  <span>{copy.pa1}</span>
                  <b>29.97 BYN</b>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section id="team" className="landing-section">
        <div className="landing-w">
          <div className="landing-hd">
            <h2>{copy.th}</h2>
          </div>
          <div className="landing-tm">
            <div>
              <img className="ph" src="/team/vladislav.jpg" alt={copy.t1} width={300} height={300} />
              <h3>{copy.t1}</h3>
              <p>{copy.tr}</p>
            </div>
            <div>
              <img className="ph" src="/team/mikhail.jpg" alt={copy.t2} width={300} height={300} />
              <h3>{copy.t2}</h3>
              <p>{copy.tr}</p>
            </div>
            <div className="landing-slot" data-k=".7" data-h=".4" style={{ '--s': '200px' } as CSSProperties} />
          </div>
        </div>
      </section>

      <section id="signup" className="landing-section landing-band">
        <div className="landing-w">
          <div className="landing-hd">
            <h2>{copy.sh}</h2>
            <p>{copy.sp}</p>
            <div className="landing-slot" data-k=".6" data-h=".5" style={{ '--s': '140px', marginTop: 24 } as CSSProperties} />
          </div>
          <div className="landing-signup-actions">
            <Link className="landing-btn landing-btn--k" to="/register/business">
              {copy.fb}
            </Link>
            <Link className="landing-btn" to="/login">
              {copy.already} {copy.login}
            </Link>
            <Link className="landing-btn" to="/catalog">
              {copy.catalog}
            </Link>
          </div>
        </div>
      </section>

      <footer className="landing-footer">
        <div className="landing-w">
          <span>{copy.footer}</span>
          <span>
            <Link to="/login">{copy.login}</Link>
            {' · '}
            <Link to="/catalog">{copy.catalog}</Link>
          </span>
        </div>
      </footer>
    </div>
  )
}
