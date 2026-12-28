// Cielo por dispersión de Rayleigh y Mie, nubes volumétricas y perspectiva aérea.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { G, COMUN } from './comun.js';
import { rng } from './textures.js';
const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
const HF = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };

// ---------- perspectiva aérea en todos los materiales: extinción por color + luz dispersada del cielo
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG\n varying vec3 vFogW;\n#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG\n vFogW=(inverse(viewMatrix)*mvPosition).xyz-cameraPosition;\n#endif`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; uniform float fogDensity; varying vec3 vFogW;\n#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
 { float fd=length(vFogW); vec3 dir=vFogW/max(fd,.01); float hh=max(cameraPosition.y+vFogW.y*.5,0.); float od=pow(fd*uFogD,1.25)*exp(-hh/1400.);
 float sg=pow(max(dot(dir,uSun),0.),6.); vec3 ext=exp(-od*mix(vec3(1.),vec3(.72,.95,1.42),fAtm));
 vec3 ins=mix(fogColor+uSunCol*sg*.22,cielo(normalize(vec3(dir.x,max(dir.y,.012),dir.z))),fAtm);
 gl_FragColor.rgb=gl_FragColor.rgb*ext+ins*(1.-ext); }
#endif`;

// ---------- tabla del cielo
const cieloMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...G, K: { value: 20 }, mie: { value: 1 } }, vertexShader: VS, fragmentShader: `varying vec2 v; uniform float K,mie; ${COMUN}
 const float RE=6360e3,RA=6460e3; const vec3 BR=vec3(5.8,13.5,33.1)*1e-6, OZ=vec3(.65,1.881,.085)*1e-6;
 float sal(vec3 o,vec3 d){ float b=dot(o,d),c=dot(o,o)-RA*RA; return -b+sqrt(b*b-c); }
 vec3 dens(float h){ return vec3(exp(-h/8000.),exp(-h/1200.),max(0.,1.-abs(h-25000.)/15000.)); }
 vec3 T(vec3 od){ return exp(-(BR*od.x+4.4e-6*mie*od.y+OZ*od.z)); }
 vec3 haciaSol(vec3 p){ float l=sal(p,uSun)/10.; vec3 od=vec3(0.); for(int i=0;i<10;i++){ vec3 q=p+uSun*l*(float(i)+.5); od+=dens(max(length(q)-RE,0.))*l; } return od; }
 void main(){ float az=(v.x-.5)*6.2831853, el=v.y*v.y*1.5707963; vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el)); float mu=dot(d,uSun); vec3 c;
  if(uNight>.5){ c=mix(uHor,uZen,1.-exp(-d.y*3.6))+uSunCol*(pow(max(mu,0.),6.)*.13+pow(max(mu,0.),60.)*.25); c+=vec3(.060,.036,.016)*exp(-d.y*9.); }
  else { vec3 o=vec3(0.,RE+60.,0.); float L=sal(o,d); vec3 od=vec3(0.),R=vec3(0.),M=vec3(0.),S=vec3(0.); float t0=0.; for(int i=1;i<=40;i++){ float t=L*pow(float(i)/40.,2.2),l=t-t0; vec3 p=o+d*(t0+l*.5); t0=t; vec3 q=dens(max(length(p)-RE,0.)); vec3 a=T(od+q*l*.5); od+=q*l; vec3 s=T(haciaSol(p)); R+=a*s*q.x*l; M+=a*s*q.y*l; S+=a*(s*.75+vec3(.10,.13,.17)*smoothstep(-.1,.4,uSun.y))*(BR*q.x+4e-6*mie*q.y)*l; }
   float pr=.0596831*(1.+mu*mu),g=.78,pm=.1193662*((1.-g*g)*(1.+mu*mu))/((2.+g*g)*pow(1.+g*g-2.*g*min(mu,.9985),1.5)); c=K*(R*BR*pr+M*4e-6*mie*pm+S*.0795775*.55); }
  gl_FragColor=vec4(c,1.); }` });

// ---------- ruido 3D para las nubes (Perlin-Worley, repetible)
function ruido3D(n = 64) {
  const r = rng(77), out = new Uint8Array(n * n * n), capas = [[4, .625], [8, .25], [16, .125]].map(([m, k]) => { const p = new Float32Array(m * m * m * 3); for (let i = 0; i < p.length; i++) p[i] = r(); return { m, k, p }; });
  const g = [4, 8, 16].map(m => ({ m, v: Float32Array.from({ length: m ** 3 }, r) })), s = t => t * t * (3 - 2 * t);
  for (let z = 0, q = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, q++) {
    let w = 0; for (const { m, k, p } of capas) { const X = x / n * m, Y = y / n * m, Z = z / n * m, a = X | 0, b = Y | 0, c = Z | 0; let d = 9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let l = -1; l < 2; l++) { const o = (((c + l + m) % m) * m * m + ((b + j + m) % m) * m + (a + i + m) % m) * 3, dx = a + i + p[o] - X, dy = b + j + p[o + 1] - Y, dz = c + l + p[o + 2] - Z, e = dx * dx + dy * dy + dz * dz; if (e < d) d = e; } w += k * (1 - Math.min(1, Math.sqrt(d))); }
    let f = 0, am = .55; for (const { m, v } of g) { const X = x / n * m, Y = y / n * m, Z = z / n * m, a = X | 0, b = Y | 0, c = Z | 0, i = s(X - a), j = s(Y - b), k = s(Z - c), V = (I, J, K) => v[((c + K) % m) * m * m + ((b + J) % m) * m + (a + I) % m]; const e = (I0) => I0; f += am * ((((V(0, 0, 0) * (1 - i) + V(1, 0, 0) * i) * (1 - j) + (V(0, 1, 0) * (1 - i) + V(1, 1, 0) * i) * j) * (1 - k)) + ((V(0, 0, 1) * (1 - i) + V(1, 0, 1) * i) * (1 - j) + (V(0, 1, 1) * (1 - i) + V(1, 1, 1) * i) * j) * k); am *= .5; }
    out[q] = Math.max(0, Math.min(255, 255 * (w * .72 + f * .42 - .04)));
  }
  const t = new THREE.Data3DTexture(out, n, n, n); t.format = THREE.RedFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
// Las nubes se trazan sobre un mapa estereográfico del cielo, por franjas, y se funden entre ciclos.
const nubeMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...G, N3: { value: null }, cam: { value: new THREE.Vector3() }, luz: { value: new THREE.Color() }, amb: { value: new THREE.Color() }, base: { value: new THREE.Color() } }, vertexShader: VS, fragmentShader: `precision highp sampler3D; varying vec2 v; uniform sampler3D N3; uniform vec3 cam,luz,amb,base; ${COMUN}
 const float A=1150.,B=2500.;
 float den(vec3 p,bool fino){ float h=(p.y-A)/(B-A); if(h<0.||h>1.) return 0.; float c=cobertura(p.xz); if(c<.10) return 0.; float alto=.35+.65*c; float pf=smoothstep(0.,.10,h)*(1.-smoothstep(alto*.45,alto,h)); vec3 q=(p+vec3(uWind.x,uTime*1.2,uWind.y))*vec3(1.,1.7,1.); float n=textureLod(N3,q/2600.,0.).r*.7+textureLod(N3,q/1130.+.3,0.).r*.3; float d=c*pf-(1.-n)*.78; if(d<=0.) return 0.; if(fino){ float e=textureLod(N3,q/620.,0.).r*.65+textureLod(N3,q/210.,0.).r*.35; d-=(1.-e)*.30*(1.-.5*d); } return clamp(d*2.6,0.,1.); }
 float hg(float m,float g){ return .0795775*(1.-g*g)/pow(1.+g*g-2.*g*m,1.5); }
 void main(){ vec2 q=(v-.5)*2.04; float r2=dot(q,q); if(r2>1.03){ gl_FragColor=vec4(0.); return; } vec3 d=normalize(vec3(2.*q.x,1.-r2,2.*q.y)); d.y=max(d.y,.004); d=normalize(d);
  float t0=(A-cam.y)/d.y,t1=min((B-cam.y)/d.y,t0+9000.); if(t0>42000.){ gl_FragColor=vec4(0.); return; }
  float mu=dot(d,uSun),ds=(t1-t0)/96.,t=t0+ds*h12(gl_FragCoord.xy); float Tr=1.,td=0.,tw=0.; vec3 L=vec3(0.); vec3 S=normalize(vec3(uSun.x,max(uSun.y,.10),uSun.z));
  for(int i=0;i<96;i++){ vec3 p=cam+d*t; if(den(p,false)<=0.){ t+=ds; continue; } float k=den(p,true); if(k>.003){ float od=0.,l=50.; for(int j=0;j<5;j++){ vec3 z=p+S*l; od+=den(z,j<2)*l*.75; l*=1.8; } float sg=.024; float h=clamp((p.y-A)/(B-A),0.,1.);
     vec3 li=vec3(0.); float a=1.,b=1.,c=1.; for(int o=0;o<3;o++){ li+=luz*b*mix(hg(mu,-.18*c),hg(mu,.72*c),.62)*exp(-od*sg*a); a*=.34; b*=.52; c*=.5; } li*=mix(1.,1.-exp(-k*9.),.45)*9.5; li+=mix(base,amb,smoothstep(0.,.55,h))*.85;
     float e=exp(-k*ds*sg); L+=Tr*(1.-e)*li; td+=t*Tr*(1.-e); tw+=Tr*(1.-e); Tr*=e; if(Tr<.012) break; } t+=ds; }
  float al=1.-Tr; if(tw>0.){ float D=td/tw; float f=exp(-pow(D*uFogD*.30,1.1)); L=mix(cielo(d)*al,L,f); } al*=smoothstep(42000.,26000.,t0); L*=smoothstep(42000.,26000.,t0); gl_FragColor=vec4(L,al); }` });

// ---------- bóveda visible
export const mapas = { a: { value: null }, b: { value: null }, k: { value: 1 } };
export const skyMat = () => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { ...G, mA: mapas.a, mB: mapas.b, mK: mapas.k }, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }', fragmentShader: `varying vec3 vD; uniform sampler2D mA,mB; uniform float mK; ${COMUN}
 vec4 nube(sampler2D t,vec2 q){ vec2 e=1.1/vec2(textureSize(t,0)); return (textureLod(t,q,0.)*2.+textureLod(t,q+vec2(e.x,e.y*.4),0.)+textureLod(t,q+vec2(-e.x*.4,e.y),0.)+textureLod(t,q-vec2(e.x,e.y*.4),0.)+textureLod(t,q-vec2(-e.x*.4,e.y),0.))/6.; }
 float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
 void main(){ vec3 d=normalize(vD); float h=max(d.y,0.); float m=max(dot(d,uSun),0.); vec3 plano=mix(uHor,uZen,1.-exp(-h*3.6))+uSunCol*(pow(m,6.)*.13+pow(m,60.)*.25); vec3 c=mix(plano,cielo(d),fAtm);
 c+=(1.-uNight)*uSunCol*(smoothstep(.99982,.99993,m)*60.+pow(m,1800.)*1.6);
 if(uNight>.5){ vec2 s=d.xz/(d.y+.35)*230.; vec2 i=floor(s); float r=h12(i); c+=step(.9955,r)*smoothstep(.32,.0,length(fract(s)-.5))*(.35+.65*h12(i+7.))*vec3(.85,.9,1.)*smoothstep(.04,.3,d.y)*.8; float lu=smoothstep(.99990,.99996,m); c+=lu*vec3(2.6,2.5,2.2)*(.75+.35*vn(d.xy*420.)); }
 if(d.y>.002){ vec2 p=d.xz/(d.y+.12); float ci=smoothstep(.48,.95,fbm(vec2(p.x*.7,p.y*2.6)*.8+9.+uWind*2e-5))*.30*smoothstep(.02,.25,d.y); c=mix(c,c*.55+(uSunCol*.62+uZen)*(1.-uNight),ci*(1.-uNight*.7)); }
 vec4 n=vec4(0.); if(fCloud>.5&&d.y>-.02){ vec2 q=d.xz/(1.+max(d.y,0.))/2.04+.5; n=mix(nube(mA,q),nube(mB,q),mK); c=c*(1.-n.a)+n.rgb; }
 float fl=pow(max(dot(d,uFlashDir),0.),26.); float fc=fbm(d.xy*vec2(9.,16.)+3.); c+=uFlash*fl*vec3(.62,.60,1.)*(.25+1.1*fc+1.6*n.a)*step(-.02,d.y);
 gl_FragColor=vec4(min(c,vec3(60.)),1.); }` });

export function crearAtmosfera(R, cam) {
  const q = new FullScreenQuad(cieloMat), tabla = new THREE.WebGLRenderTarget(256, 192, { ...HF, wrapS: THREE.RepeatWrapping }); G.uSkyT.value = tabla.texture;
  nubeMat.uniforms.N3.value = ruido3D(); let rts = [], tam = 0, paso = 0, partes = 16;
  const pinta = (m, rt) => { const o = R.getRenderTarget(); q.material = m; R.setRenderTarget(rt); q.render(R); R.setRenderTarget(o); };
  const franja = (rt, i, n) => { rt.scissorTest = true; const a = Math.floor(tam * i / n), b = Math.floor(tam * (i + 1) / n); rt.scissor.set(0, a, tam, b - a); pinta(nubeMat, rt); };
  const inicia = () => { nubeMat.uniforms.cam.value.copy(cam.position); };
  const A = {
    calidad(t, p) { partes = p; if (t == tam) return; tam = t; rts.forEach(r => r.dispose()); rts = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(t, t, HF)); A.completa(); },
    completa() { if (!tam) return; inicia(); franja(rts[1], 0, 1); mapas.a.value = mapas.b.value = rts[1].texture; mapas.k.value = 1; paso = 0; },
    hora(t) { cieloMat.uniforms.K.value = t.K; cieloMat.uniforms.mie.value = t.mie; const n = nubeMat.uniforms; n.luz.value.copy(t.nluz); n.amb.value.copy(t.namb); n.base.value.copy(t.nbase); pinta(cieloMat, tabla); A.completa(); },
    // un trozo del siguiente mapa por cuadro
    avanza() { if (!tam || !G.fCloud.value) return; if (paso == 0) inicia(); franja(rts[2], paso, partes); mapas.k.value = Math.min(1, (paso + 1) / partes); if (++paso >= partes) { paso = 0; rts.push(rts.shift()); mapas.a.value = rts[0].texture; mapas.b.value = rts[1].texture; mapas.k.value = 0; } },
  }; return A;
}
