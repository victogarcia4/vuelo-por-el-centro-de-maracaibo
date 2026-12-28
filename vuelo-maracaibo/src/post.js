// Cadena de imagen: reflejo planar, oclusión ambiental, luz volumétrica, bloom y corrección de color.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { G, COMUN } from './comun.js';
const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
const HF = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
const mat = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader, uniforms });
const u = v => ({ value: v });
export function crearPost(R, scene, cam, sun) {
  let esc = scene; // escena en curso: la ciudad o el interior de la Basílica
  const q = new FullScreenQuad(), P = (m, rt) => { q.material = m; R.setRenderTarget(rt); q.render(R); };
  const depth = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType), main = new THREE.WebGLRenderTarget(4, 4, { ...HF, depthBuffer: true, samples: 4, depthTexture: depth });
  const h1 = new THREE.WebGLRenderTarget(4, 4, HF), h2 = h1.clone(), v1 = h1.clone(), v2 = h1.clone(), ref = new THREE.WebGLRenderTarget(4, 4, { ...HF, depthBuffer: true, samples: 0 });
  const down = [], up = []; for (let i = 0; i < 6; i++) { down.push(new THREE.WebGLRenderTarget(4, 4, HF)); if (i < 5) up.push(new THREE.WebGLRenderTarget(4, 4, HF)); }
  G.uRefT.value = ref.texture; const inv = u(new THREE.Matrix4()), iv = u(new THREE.Matrix4()), px = u(new THREE.Vector2()), hpx = u(new THREE.Vector2());
  const Z = 'uniform sampler2D tD; uniform mat4 iP; vec3 vp(vec2 c){ vec4 p=iP*vec4(vec3(c,textureLod(tD,c,0.).r)*2.-1.,1.); return p.xyz/p.w; }';
  // oclusión ambiental: normales sacadas de la profundidad, radio de 0,3 a 5 m
  const ao = mat(`varying vec2 v; uniform vec2 px; uniform float esc; ${COMUN} ${Z}
   void main(){ vec3 p=vp(v); float z=-p.z; if(z>1400.){ gl_FragColor=vec4(1.,z,0.,1.); return; }
    vec3 a=vp(v+vec2(px.x,0.))-p,b=p-vp(v-vec2(px.x,0.)),c=vp(v+vec2(0.,px.y))-p,d=p-vp(v-vec2(0.,px.y)); vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
    float an=ign(gl_FragCoord.xy)*6.2831853,o=0.,w=0.; for(int i=0;i<14;i++){ float k=(float(i)+.5)/14.,Rm=mix(.35,5.,k*k); float r=min(Rm*esc/z,.16); float t=float(i)*2.3999632+an; vec2 s=v+vec2(cos(t)*px.x/px.y,sin(t))*r; if(s.x<0.||s.y<0.||s.x>1.||s.y>1.) continue; vec3 e=vp(s)-p; float l=dot(e,e); float f=max(0.,1.-l/(Rm*Rm*5.)); o+=max(0.,dot(e,n)/sqrt(l+1e-4)-.10-.0006*z)*f; w+=1.; }
    float A=clamp(1.-o/max(w,1.)*2.5,0.,1.); gl_FragColor=vec4(mix(A,1.,smoothstep(500.,1400.,z)),z,0.,1.); }`, { ...G, tD: u(depth), iP: inv, px: hpx, esc: u(1) });
  // luz volumétrica: rayos del sol con el mapa de sombras y halo del alumbrado de noche
  const vol = mat(`varying vec2 v; uniform mat4 iV,uShM; uniform sampler2D uShT; uniform float pasos; ${COMUN} ${Z}
   void main(){ vec3 p=vp(v); float D=length(p); vec3 dir=(iV*vec4(p/D,0.)).xyz; vec3 ro=(iV*vec4(0.,0.,0.,1.)).xyz; float tm=min(D,2600.),j=ign(gl_FragCoord.xy+7.),t0=0.; vec3 L=vec3(0.); float mu=dot(dir,uSun);
    float g=.70,ph=.0795775*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)+.018; vec3 luz=uSunCol*ph*(1.-uNight*.4)*(uNight>.5?1.:mix(3.6,9.,smoothstep(.12,.45,uSun.y)));
    for(float i=0.;i<pasos;i++){ float t=tm*pow((i+j)/pasos,1.8),t1=tm*pow((i+1.)/pasos,1.8),dt=t1-t0; t0=t1; vec3 w=ro+dir*t; float al=max(w.y-8.,0.); float de=(.55*exp(-al/38.)+.45*exp(-al/420.))*exp(-t/1500.);
     vec4 s=uShM*vec4(w,1.); float vi=1.; vec2 e=abs(s.xy-.5); if(max(e.x,e.y)<.498) vi=step(s.z-.0006,textureLod(uShT,s.xy,0.).r); vi*=sombraNube(w);
     L+=luz*vi*de*dt*.00062; if(uNight>.05) L+=cityL(w)*exp(-al/9.)*exp(-t/700.)*dt*.0045*uNight; }
    gl_FragColor=vec4(L,1.); }`, { ...G, tD: u(depth), iP: inv, iV: iv, pasos: u(24) });
  // desenfoque que respeta los bordes de profundidad
  const blur = mat(`varying vec2 v; uniform sampler2D tA,tV; uniform vec2 d; uniform float cual; void main(){ vec4 c=textureLod(tA,v,0.); float z=c.y; vec4 s=vec4(0.); float W=0.; for(int i=-3;i<=3;i++){ vec2 q=v+d*float(i); vec2 a=textureLod(tA,q,0.).xy; float w=exp(-float(i*i)*.12)*exp(-abs(a.y-z)/(.04*z+.15)); s+=(cual<.5?vec4(a.x,0.,0.,0.):textureLod(tV,q,0.))*w; W+=w; } s/=W; gl_FragColor=cual<.5?vec4(s.x,z,0.,1.):s; }`, { tA: u(null), tV: u(null), d: u(new THREE.Vector2()), cual: u(0) });
  // bloom por emisión: solo entra lo que supera el blanco difuso
  const bajar = mat(`varying vec2 v; uniform sampler2D t; uniform vec2 p; uniform float uno,um; vec3 S(vec2 o){ return textureLod(t,v+o*p,0.).rgb; } float ka(vec3 c){ return 1./(1.+max(c.r,max(c.g,c.b))); } vec3 pre(vec3 c){ c=min(c,vec3(40.)); float m=max(c.r,max(c.g,c.b)); float s=clamp(m-um+.35,0.,.7); s=s*s/1.4; return c*max(s,m-um)/max(m,1e-4); }
   void main(){ if(uno>.5){ vec3 a=pre(S(vec2(-1.,-1.))),b=pre(S(vec2(1.,-1.))),c=pre(S(vec2(-1.,1.))),d=pre(S(vec2(1.,1.))); float x=ka(a),y=ka(b),z=ka(c),w=ka(d); gl_FragColor=vec4((a*x+b*y+c*z+d*w)/(x+y+z+w),1.); return; }
    vec3 c=S(vec2(0.))*.125+(S(vec2(-2.,-2.))+S(vec2(2.,-2.))+S(vec2(-2.,2.))+S(vec2(2.,2.)))*.03125+(S(vec2(0.,-2.))+S(vec2(-2.,0.))+S(vec2(2.,0.))+S(vec2(0.,2.)))*.0625+(S(vec2(-1.,-1.))+S(vec2(1.,-1.))+S(vec2(-1.,1.))+S(vec2(1.,1.)))*.125; gl_FragColor=vec4(c,1.); }`, { t: u(null), p: u(new THREE.Vector2()), uno: u(0), um: u(1.1) });
  const subir = mat(`varying vec2 v; uniform sampler2D t,b; uniform vec2 p; vec3 S(float x,float y){ return textureLod(t,v+vec2(x,y)*p,0.).rgb; } void main(){ vec3 c=(S(-1.,-1.)+S(1.,-1.)+S(-1.,1.)+S(1.,1.)+2.*(S(0.,-1.)+S(-1.,0.)+S(1.,0.)+S(0.,1.))+4.*S(0.,0.))/16.; gl_FragColor=vec4(textureLod(b,v,0.).rgb+c*.85,1.); }`, { t: u(null), b: u(null), p: u(new THREE.Vector2()) });
  // mezcla final y corrección de color
  const fin = mat(`varying vec2 v; uniform sampler2D tC,tA,tV,tB; uniform vec2 r; uniform float ex,kA,kV,kB,kG,tt,con,sat,tem; uniform vec3 som,alt; ${COMUN}
   vec3 aces(vec3 c){ const mat3 I=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),O=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c=I*c; vec3 a=c*(c+.0245786)-.000090537,b=c*(.983729*c+.4329510)+.238081; return clamp(O*(a/b),0.,1.); }
   vec3 lee(vec2 q){ return textureLod(tC,q,0.).rgb; }
   void main(){ vec2 c=v-.5; float d=dot(c,c); vec2 o=c*d*.0016*kG,e=1./r; vec3 k=vec3(lee(v+o).r,lee(v).g,lee(v-o).b); k=max(k,0.);
    float A=textureLod(tA,v,0.).r; float l0=dot(k,vec3(.25,.6,.15)); k*=mix(1.,A,kA*(1.-.55*smoothstep(.45,1.6,l0))); k+=textureLod(tV,v,0.).rgb*kV; k+=textureLod(tB,v,0.).rgb*kB;
    k*=ex/.6; k*=mix(vec3(1.),vec3(1.+tem,1.,1.-tem),kG); k=aces(k); k=mix(k*12.92,1.055*pow(max(k,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,k));
    float l=dot(k,vec3(.3,.59,.11)); vec3 z=k; z=mix(z,z*z*(3.-2.*z),con); z+=som*(1.-l)*(1.-l)*.5+alt*l*l*.5; float l2=dot(z,vec3(.3,.59,.11)); float viv=1.-clamp(max(z.r,max(z.g,z.b))-min(z.r,min(z.g,z.b)),0.,1.); z=mix(vec3(l2),z,1.+sat*viv); z*=1.-d*.34; k=mix(k,z,kG);
    k+=(h12(v*r+fract(tt)*91.)-.5)*.022*(1.-l*.6); gl_FragColor=vec4(k,1.); }`, { ...G, tC: u(main.texture), tA: u(h1.texture), tV: u(v1.texture), tB: u(up[0].texture), r: px, ex: u(1), kA: u(1), kV: u(1), kB: u(.1), kG: u(1), tt: G.uTime, con: u(.2), sat: u(.05), tem: u(0), som: u(new THREE.Vector3()), alt: u(new THREE.Vector3()) });
  // ---------- reflejo planar
  const rc = new THREE.PerspectiveCamera(), plano = new THREE.Plane(), cp = new THREE.Vector4(), Q = new THREE.Vector4(), N = new THREE.Vector3(0, 1, 0), pv = new THREE.Vector3(), vw = new THREE.Vector3(), tg = new THREE.Vector3(), rm = new THREE.Matrix4();
  const refleja = (y, oculta) => { cam.updateMatrixWorld(); rm.extractRotation(cam.matrixWorld); pv.copy(cam.position); vw.set(pv.x, 2 * y - pv.y, pv.z); tg.set(0, 0, -1).applyMatrix4(rm).add(pv); tg.y = 2 * y - tg.y; rc.position.copy(vw); rc.up.set(0, 1, 0).applyMatrix4(rm); rc.up.y *= -1; rc.lookAt(tg); rc.near = cam.near; rc.far = cam.far; rc.updateMatrixWorld(); rc.projectionMatrix.copy(cam.projectionMatrix);
    G.uRefM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(rc.projectionMatrix).multiply(rc.matrixWorldInverse);
    plano.setFromNormalAndCoplanarPoint(N, pv.set(0, y, 0)).applyMatrix4(rc.matrixWorldInverse); cp.set(plano.normal.x, plano.normal.y, plano.normal.z, plano.constant); const m = rc.projectionMatrix.elements; Q.set((Math.sign(cp.x) + m[8]) / m[0], (Math.sign(cp.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]); cp.multiplyScalar(2 / cp.dot(Q)); m[2] = cp.x; m[6] = cp.y; m[10] = cp.z + 1 - .003; m[14] = cp.w; rc.projectionMatrixInverse.copy(rc.projectionMatrix).invert();
    const vis = oculta.map(o => o.visible); oculta.forEach(o => o.visible = false); const sk = esc.userData.cielo; sk?.position.copy(rc.position); R.setRenderTarget(ref); R.clear(); R.render(esc, rc); sk?.position.copy(cam.position); oculta.forEach((o, i) => o.visible = vis[i]); };
  const X = { escena(e) { esc = e; }, fin: fin.uniforms, bloomUm: bajar.uniforms.um, main, on: { ao: 1, vol: 1, bloom: 1, refl: 1, grade: 1 }, refW: 1024, bloomK: .1,
    size(w, h) { main.setSize(w, h); px.value.set(w, h); const a = Math.max(2, w >> 1), b = Math.max(2, h >> 1); for (const t of [h1, h2, v1, v2]) t.setSize(a, b); hpx.value.set(1 / a, 1 / b); let x = a, y = b; down.forEach((t, i) => { t.setSize(x, y); up[i]?.setSize(x, y); x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); }); const k = Math.min(1, X.refW / w); ref.setSize(Math.round(w * k), Math.round(h * k)); },
    muestras(n) { if (main.samples != n) { main.samples = n; main.dispose(); } }, pasos(n) { vol.uniforms.pasos.value = n; },
    render(planoY, oculta) {
      R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = true; if (planoY !== null) refleja(planoY, oculta);
      R.setRenderTarget(main); R.clear(); R.render(esc, cam); inv.value.copy(cam.projectionMatrixInverse); iv.value.copy(cam.matrixWorld);
      if (sun.shadow.map) { G.uShT.value = sun.shadow.map.depthTexture; G.uShM.value.copy(sun.shadow.matrix); }
      const o = X.on; if (o.ao || o.vol) { ao.uniforms.esc.value = cam.projectionMatrix.elements[5] * .5; P(ao, h1); if (o.vol) P(vol, v1);
        const b = blur.uniforms; for (const k of [1, 0]) { if (k && !o.vol) continue; b.cual.value = k; const a = k ? v1 : h1, c = k ? v2 : h2; b.tA.value = h1.texture; b.tV.value = v1.texture; b.d.value.set(hpx.value.x, 0); P(blur, c); b.tV.value = v2.texture; if (!k) b.tA.value = h2.texture; b.d.value.set(0, hpx.value.y); P(blur, a); } }
      if (o.bloom) { const d = bajar.uniforms, s = subir.uniforms; let src = main; down.forEach((t, i) => { d.t.value = src.texture; d.p.value.set(1 / src.width, 1 / src.height); d.uno.value = i ? 0 : 1; P(bajar, t); src = t; }); for (let i = 4; i >= 0; i--) { const a = i == 4 ? down[5] : up[i + 1]; s.t.value = a.texture; s.b.value = down[i].texture; s.p.value.set(1 / a.width, 1 / a.height); P(subir, up[i]); } }
      const f = fin.uniforms; f.kA.value = o.ao ? .95 : 0; f.kV.value = o.vol ? 1 : 0; f.kB.value = o.bloom ? X.bloomK : 0; f.kG.value = o.grade ? 1 : 0; P(fin, null);
    } }; return X;
}
