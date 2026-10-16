import { useEffect, useRef } from 'react'
import { startOrb } from '@/features/landing/orb/startOrb.ts'

export function OrbCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = canvasRef.current
    return canvas ? startOrb(canvas) : undefined
  }, [])
  return <canvas ref={canvasRef} className="landing-orb-canvas" id="orb" aria-hidden="true" />
}
