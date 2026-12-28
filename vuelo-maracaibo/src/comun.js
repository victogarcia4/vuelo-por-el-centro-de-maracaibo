// Uniformes y funciones GLSL que comparten todos los materiales.
import * as THREE from 'three';
const u = v => ({ value: v });
export const G = {
  uTime: u(0), uNight: u(0), uLight: u(null), uCore: u(new THREE.Vector4()), uNoise: u(null), uPbrT: u(null), uSkyT: u(null),
  uSun: u(new THREE.Vector3(0, 1, 0)), uSunCol: u(new THREE.Color()), uZen: u(new THREE.Color()), uHor: u(new THREE.Color()), uCloud: u(.5),
  uFlash: u(0), uFlashDir: u(new THREE.Vector3(0, .08, 1).normalize()),
  uWind: u(new THREE.Vector2()), uFogD: u(1e-4), uShR: u(200), // ancho del mapa de sombras en metros
  uShT: u(null), uShM: u(new THREE.Matrix4()), // mapa de sombras para luz volumétrica y partículas
  uRefT: u(null), uRefM: u(new THREE.Matrix4()), uRefK: u(new THREE.Vector2()), // reflejo planar: x lago, y estanque
  // interruptores 0..1
  fPbr: u(1), fSoft: u(1), fSss: u(1), fAtm: u(1), fCloud: u(1),
};
export const COMUN = /* glsl */`
#ifndef VM_COMUN
#define VM_COMUN
uniform float uTime,uNight,uCloud,uFogD,uShR,fPbr,fSoft,fSss,fAtm,fCloud,uFlash; uniform vec2 uWind,uRefK; uniform vec3 uSun,uSunCol,uZen,uHor,uFlashDir; uniform vec4 uCore;
uniform sampler2D uLight,uNoise,uSkyT,uRefT; uniform mat4 uRefM;
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 cityL(vec3 w){vec2 q=(w.xz-uCore.xy)/uCore.zw; return textureLod(uLight,q,0.).rgb;}
// cielo precalculado por dispersión atmosférica
vec3 cielo(vec3 d){ return textureLod(uSkyT,vec2(atan(d.z,d.x)*.15915494+.5,sqrt(asin(clamp(d.y,0.,1.))/1.5707963)),0.).rgb; }
// mapa de cobertura de nubes: lo usan las nubes y la sombra que dejan en el suelo
float cobertura(vec2 p){ p+=uWind; float a=textureLod(uNoise,p/21000.,0.).g,b=textureLod(uNoise,p/6300.+.37,0.).r; return clamp((a*.62+b*.38-(1.-uCloud))*5.,0.,1.); }
float sombraNube(vec3 w){ if(fCloud<.5) return 1.; vec2 p=w.xz+uSun.xz/max(uSun.y,.22)*(1500.-w.y); return 1.-.62*smoothstep(.12,.75,cobertura(p))*smoothstep(.02,.3,uSun.y); }
#endif
`;
THREE.ShaderChunk.common += COMUN;
