import * as THREE from 'three'
import { FRAGMENT_SHADER, VERTEX_SHADER } from '@/features/landing/orb/shaders.ts'
import type { SlotTarget } from '@/features/landing/orb/slots.ts'

const SPHERE_DETAIL = 48
const MAX_PIXEL_RATIO = 2
const SHADER_EASE = 0.06
const ROTATION_EASE = 0.04
const FOLLOW_EASE = 0.1
const NAV_HEIGHT = 60

/** The 3D blob that glides to the nearest `.landing-slot` and follows the pointer. */
export class Orb {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -3000, 3000)
  private readonly clock = new THREE.Clock()
  private readonly uniforms = { t: { value: 0 }, k: { value: 0.9 }, h: { value: 0.5 } }
  private readonly material: THREE.ShaderMaterial
  private readonly mesh: THREE.Mesh
  private readonly current = { x: window.innerWidth * 0.7, y: window.innerHeight * 0.5, size: 200 }
  private readonly reduceMotion: MediaQueryList
  private width = 1
  private height = 1
  private pointerX = 0
  private pointerY = 0

  /** Throws when the browser cannot create a WebGL context. */
  constructor(canvas: HTMLCanvasElement, reduceMotion: MediaQueryList) {
    this.reduceMotion = reduceMotion
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
    this.camera.position.z = 10
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
    })
    this.mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, SPHERE_DETAIL), this.material)
    this.scene.add(this.mesh)
  }

  resize() {
    this.width = window.innerWidth
    this.height = window.innerHeight
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO))
    this.renderer.setSize(this.width, this.height, false)
    this.camera.left = -this.width / 2
    this.camera.right = this.width / 2
    this.camera.top = this.height / 2
    this.camera.bottom = -this.height / 2
    this.camera.updateProjectionMatrix()
  }

  pointerMoved(event: PointerEvent) {
    this.pointerX = event.clientX / window.innerWidth - 0.5
    this.pointerY = event.clientY / window.innerHeight - 0.5
  }

  /** Slides toward the slot when there is one, then draws. */
  frame(target: SlotTarget | null) {
    if (target) this.follow(target)
    this.draw()
  }

  dispose() {
    this.material.dispose()
    this.mesh.geometry.dispose()
    this.renderer.dispose()
  }

  private get ease(): number {
    return this.reduceMotion.matches ? 1 : FOLLOW_EASE
  }

  private follow(target: SlotTarget) {
    const radius = target.width / 2.2
    const lowest = this.height - radius * 0.6
    const targetY = Math.min(Math.max(target.cy, NAV_HEIGHT + radius * 0.6), lowest)
    const dx = (target.cx - this.current.x) * this.ease
    const dy = (targetY - this.current.y) * this.ease
    this.current.x += dx
    this.current.y += dy
    this.current.size += (radius - this.current.size) * this.ease
    this.stretch(dx, dy)
    this.uniforms.k.value += (target.k - this.uniforms.k.value) * SHADER_EASE
    this.uniforms.h.value += (target.h - this.uniforms.h.value) * SHADER_EASE
  }

  /** Squashes the blob along the direction it is moving. */
  private stretch(dx: number, dy: number) {
    const sx = Math.min(Math.abs(dx) * 0.012, 0.3)
    const sy = Math.min(Math.abs(dy) * 0.012, 0.3)
    const size = this.current.size
    this.mesh.scale.set(size * (1 + sx - sy * 0.5), size * (1 + sy - sx * 0.5), size)
  }

  private draw() {
    const { mesh, uniforms } = this
    mesh.position.set(this.current.x - this.width / 2, this.height / 2 - this.current.y, 0)
    if (!this.reduceMotion.matches) uniforms.t.value = this.clock.getElapsedTime() * 0.8
    mesh.rotation.y += (this.pointerX * 1.2 - mesh.rotation.y) * ROTATION_EASE
    mesh.rotation.x += (this.pointerY * 0.8 - mesh.rotation.x) * ROTATION_EASE
    this.renderer.render(this.scene, this.camera)
  }

  get size(): { width: number; height: number } {
    return { width: this.width, height: this.height }
  }
}
