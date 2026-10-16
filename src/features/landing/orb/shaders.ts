/** Wobbles the sphere's surface; `k` scales the wobble. */
export const VERTEX_SHADER = `
uniform float t;
uniform float k;
varying vec3 vN;
varying vec3 vP;
void main(){
  vec3 p=position;
  float d=sin(p.x*2.+t)*sin(p.y*2.3+t*1.1)*sin(p.z*2.1+t*.9);
  p+=normal*d*.2*k;
  vP=p;
  vN=normalize(normalMatrix*normal);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`

/** Teal-to-coral colour drift; `h` shifts the balance between the two. */
export const FRAGMENT_SHADER = `
uniform float t;
uniform float h;
varying vec3 vN;
varying vec3 vP;
void main(){
  float n=(sin(vP.x*2.2+t*.7)+sin(vP.y*2.6-t*.5)+sin(vP.z*2.3+t*.6))/6.+.5;
  vec3 teal=vec3(.23,.61,.63),coral=vec3(.88,.52,.42),dark=vec3(.08,.2,.22),cream=vec3(.99,.97,.95);
  vec3 col=mix(teal,coral,smoothstep(.3,.7,n+(h-.5)*.9));
  col=mix(col,dark,smoothstep(.62,.95,1.-n)*.35);
  float l=dot(vN,normalize(vec3(-.5,.7,.8)))*.5+.5;
  col*=.78+.34*l;
  col=mix(col,cream,pow(1.-abs(vN.z),3.)*.5);
  gl_FragColor=vec4(col,1.);
}`
