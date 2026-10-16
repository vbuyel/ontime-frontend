import { lazy, Suspense } from 'react'
import { BookingDemo } from '@/features/landing/demo/BookingDemo.tsx'
import { Features } from '@/features/landing/sections/Features.tsx'
import { Hero } from '@/features/landing/sections/Hero.tsx'
import { Intro } from '@/features/landing/sections/Intro.tsx'
import { Nav } from '@/features/landing/sections/Nav.tsx'
import { Pricing } from '@/features/landing/sections/Pricing.tsx'
import { Footer, Signup } from '@/features/landing/sections/Signup.tsx'
import { Team } from '@/features/landing/sections/Team.tsx'
import { useIntro } from '@/features/landing/useIntro.ts'
import { useReveal } from '@/features/landing/useReveal.ts'
import '@/features/landing/landing.css'

const OrbCanvas = lazy(() => import('@/features/landing/OrbCanvas.tsx').then((m) => ({ default: m.OrbCanvas })))

export function LandingPage() {
  const intro = useIntro()
  useReveal()
  return (
    <div className={`landing${intro.lock ? ' lock' : ''}${intro.ready ? ' ready' : ''}`}>
      <Suspense fallback={null}>
        <OrbCanvas />
      </Suspense>
      {intro.gone ? null : <Intro go={intro.go} />}
      <Nav />
      <Hero />
      <BookingDemo />
      <Features />
      <Pricing />
      <Team />
      <Signup />
      <Footer />
    </div>
  )
}
