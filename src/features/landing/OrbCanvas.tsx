import { useEffect, useRef } from 'react'
import * as THREE from 'three'

export function OrbCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const mobileMq = window.matchMedia('(max-width:860px)')
    const reduceMq = window.matchMedia('(prefers-reduced-motion:reduce)')
    if (mobileMq.matches) return

    let raf = 0
    let disposed = false
    let W = 1
    let H = 1
    let mx = 0
    let my = 0
    const cur = { x: window.innerWidth * 0.7, y: window.innerHeight * 0.5, s: 200 }

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
    } catch {
      return
    }

    const scene = new THREE.Scene()
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -3000, 3000)
    cam.position.z = 10

    const uniforms = {
      t: { value: 0 },
      k: { value: 0.9 },
      h: { value: 0.5 },
    }

    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `uniform float t;uniform float k;varying vec3 vN;varying vec3 vP;void main(){vec3 p=position;float d=sin(p.x*2.+t)*sin(p.y*2.3+t*1.1)*sin(p.z*2.1+t*.9);p+=normal*d*.2*k;vP=p;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform float t;uniform float h;varying vec3 vN;varying vec3 vP;void main(){
float n=(sin(vP.x*2.2+t*.7)+sin(vP.y*2.6-t*.5)+sin(vP.z*2.3+t*.6))/6.+.5;
vec3 teal=vec3(.23,.61,.63),coral=vec3(.88,.52,.42),dark=vec3(.08,.2,.22),cream=vec3(.99,.97,.95);
vec3 col=mix(teal,coral,smoothstep(.3,.7,n+(h-.5)*.9));
col=mix(col,dark,smoothstep(.62,.95,1.-n)*.35);
float l=dot(vN,normalize(vec3(-.5,.7,.8)))*.5+.5;col*=.78+.34*l;
col=mix(col,cream,pow(1.-abs(vN.z),3.)*.5);
gl_FragColor=vec4(col,1.);}`,
    })

    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 48), material)
    scene.add(mesh)

    const clock = new THREE.Clock()

    const onPointer = (e: PointerEvent) => {
      mx = e.clientX / window.innerWidth - 0.5
      my = e.clientY / window.innerHeight - 0.5
    }

    const resize = () => {
      W = window.innerWidth
      H = window.innerHeight
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
      renderer.setSize(W, H, false)
      cam.left = -W / 2
      cam.right = W / 2
      cam.top = H / 2
      cam.bottom = -H / 2
      cam.updateProjectionMatrix()
    }

    resize()
    addEventListener('resize', resize)
    addEventListener('pointermove', onPointer)

    const step = () => {
      if (disposed) return
      if (mobileMq.matches) {
        raf = requestAnimationFrame(step)
        return
      }

      let bestCx = 0
      let bestCy = 0
      let bestW = 0
      let found = false
      let bd = 1e9
      let bk = 0.9
      let bh = 0.5

      document.querySelectorAll('.landing-slot').forEach((node) => {
        const e = node as HTMLElement
        const q = e.getBoundingClientRect()
        if (!q.width) return
        const cx = q.left + q.width / 2
        const cy = q.top + q.height / 2
        const d = Math.abs(cy - H / 2) + Math.abs(cx - W / 2) * 0.5
        if (d < bd) {
          bd = d
          found = true
          bestCx = cx
          bestCy = cy
          bestW = q.width
          bk = +(e.dataset.k || 0.9)
          bh = +(e.dataset.h || 0.5)
        }
      })

      if (found) {
        const R = bestW / 2.2
        const tx = bestCx
        const ty = Math.min(Math.max(bestCy, 60 + R * 0.6), H - R * 0.6)
        const f = reduceMq.matches ? 1 : 0.1
        const dx = (tx - cur.x) * f
        const dy = (ty - cur.y) * f
        cur.x += dx
        cur.y += dy
        cur.s += (R - cur.s) * f
        const sx = Math.min(Math.abs(dx) * 0.012, 0.3)
        const sy = Math.min(Math.abs(dy) * 0.012, 0.3)
        mesh.scale.set(cur.s * (1 + sx - sy * 0.5), cur.s * (1 + sy - sx * 0.5), cur.s)
        uniforms.k.value += (bk - uniforms.k.value) * 0.06
        uniforms.h.value += (bh - uniforms.h.value) * 0.06
      }

      mesh.position.set(cur.x - W / 2, H / 2 - cur.y, 0)
      if (!reduceMq.matches) uniforms.t.value = clock.getElapsedTime() * 0.8
      mesh.rotation.y += (mx * 1.2 - mesh.rotation.y) * 0.04
      mesh.rotation.x += (my * 0.8 - mesh.rotation.x) * 0.04
      renderer.render(scene, cam)
      raf = requestAnimationFrame(step)
    }

    raf = requestAnimationFrame(step)

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      removeEventListener('resize', resize)
      removeEventListener('pointermove', onPointer)
      material.dispose()
      mesh.geometry.dispose()
      renderer.dispose()
    }
  }, [])

  return <canvas ref={canvasRef} className="landing-orb-canvas" id="orb" aria-hidden="true" />
}
