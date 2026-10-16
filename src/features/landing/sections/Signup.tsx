import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { copy } from '@/features/landing/copy.ts'
import { Slot } from '@/features/landing/sections/Slot.tsx'

const ORB_STYLE = { '--s': '140px', marginTop: 24 } as CSSProperties

function SignupActions() {
  return (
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
  )
}

export function Signup() {
  return (
    <section id="signup" className="landing-section landing-band">
      <div className="landing-w">
        <div className="landing-hd">
          <h2>{copy.sh}</h2>
          <p>{copy.sp}</p>
          <Slot k=".6" h=".5" style={ORB_STYLE} />
        </div>
        <SignupActions />
      </div>
    </section>
  )
}

export function Footer() {
  return (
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
  )
}
