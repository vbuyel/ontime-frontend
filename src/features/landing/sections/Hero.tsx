import { Link } from 'react-router'
import { copy } from '@/features/landing/copy.ts'
import { Slot } from '@/features/landing/sections/Slot.tsx'

function HeroActions() {
  return (
    <div className="landing-hero-actions">
      <a className="landing-btn landing-btn--k" href="#flow">
        {copy.try}
      </a>
      <Link className="landing-btn" to="/register/business">
        {copy.cta}
      </Link>
    </div>
  )
}

export function Hero() {
  return (
    <header className="landing-hero">
      <div className="landing-w">
        <div className="t">
          <span className="landing-hero-kicker">{copy.heroKicker}</span>
          <h1>{copy.h1}</h1>
          <p>{copy.sub}</p>
          <HeroActions />
        </div>
        <Slot k=".9" h=".5" />
      </div>
    </header>
  )
}
