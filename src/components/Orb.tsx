import { useEffect, useRef } from "react";
import { IcosahedronGeometry, Mesh, OrthographicCamera, Scene, ShaderMaterial, WebGLRenderer } from "three";
import type { State } from "./VoiceCall";

// The landing hero's shader orb (frontend/public/landing.html): k = wobble, h = teal → coral.
const vertexShader = `uniform float t;uniform float k;varying vec3 vN;varying vec3 vP;void main(){vec3 p=position;float d=sin(p.x*2.+t)*sin(p.y*2.3+t*1.1)*sin(p.z*2.1+t*.9);p+=normal*d*.2*k;vP=p;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`;
const fragmentShader = `uniform float t;uniform float h;varying vec3 vN;varying vec3 vP;void main(){
float n=(sin(vP.x*2.2+t*.7)+sin(vP.y*2.6-t*.5)+sin(vP.z*2.3+t*.6))/6.+.5;
vec3 teal=vec3(.23,.61,.63),coral=vec3(.88,.52,.42),dark=vec3(.08,.2,.22),cream=vec3(.99,.97,.95);
vec3 col=mix(teal,coral,smoothstep(.3,.7,n+(h-.5)*.9));
col=mix(col,dark,smoothstep(.62,.95,1.-n)*.35);
float l=dot(vN,normalize(vec3(-.5,.7,.8)))*.5+.5;col*=.78+.34*l;
col=mix(col,cream,pow(1.-abs(vN.z),3.)*.5);
gl_FragColor=vec4(col,1.);}`;

/** [wobble, speed, coral share] per call state. */
const LOOK: Record<State, [number, number, number]> = {
  connecting: [0.4, 0.3, 0.5],
  ready: [0.9, 0.8, 0.5],
  recording: [1.7, 2.2, 0.9],
  thinking: [1.2, 1.4, 0.25],
  ended: [0.4, 0.3, 0.5],
};

export function Orb({ state }: { state: State }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const look = useRef(LOOK[state]);
  look.current = LOOK[state];

  useEffect(() => {
    const renderer = new WebGLRenderer({ canvas: canvas.current!, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(canvas.current!.clientWidth, canvas.current!.clientHeight, false);
    const uniforms = { t: { value: 0 }, k: { value: look.current[0] }, h: { value: look.current[2] } };
    const material = new ShaderMaterial({ uniforms, vertexShader, fragmentShader });
    const geometry = new IcosahedronGeometry(1, 48);
    const scene = new Scene().add(new Mesh(geometry, material));
    // zoomed inside the sphere's smallest wobbled radius (1 − 0.2·1.7), so the CSS circle never shows its edge
    const camera = new OrthographicCamera(-0.62, 0.62, 0.62, -0.62, -10, 10);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const draw = () => {
      const [k, speed, h] = look.current;
      uniforms.k.value += (k - uniforms.k.value) * 0.06;
      uniforms.h.value += (h - uniforms.h.value) * 0.06;
      if (!still) uniforms.t.value += speed / 60;
      renderer.render(scene, camera);
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(frame);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    };
  }, []);

  return <canvas ref={canvas} className={`call-orb ${state}`} aria-hidden />;
}
