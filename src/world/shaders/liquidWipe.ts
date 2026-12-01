// SPEC §6.1 — 챕터 전환 리퀴드 와이프. uOrigin에서 퍼지는 원형 마스크 + simplex noise로 출렁이는 경계.
// cover 0→1: 원액이 화면을 덮음 / reveal 0→1: 가운데에 구멍이 열리며 새 장면이 드러남 (방울을 통과하는 느낌)
export const wipeVert = /* glsl */ `
attribute vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export const wipeFrag = /* glsl */ `
precision highp float;
uniform vec2 uRes;
uniform vec2 uOrigin;   // 0..1, y는 위에서 아래
uniform float uCover;
uniform float uReveal;
uniform float uTime;
uniform float uTint;    // 0 원액 톤, 1 잎 톤

// Ashima simplex 3D noise
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}

void main(){
  vec2 frag = gl_FragCoord.xy;
  vec2 o = vec2(uOrigin.x, 1.0 - uOrigin.y) * uRes;
  vec2 p = (frag - o) / uRes.y;
  float d = length(p);
  // 화면 끝까지의 최대 거리
  vec2 far = max(o, uRes - o) / uRes.y;
  float maxR = length(far) * 1.12;

  float n = snoise(vec3(p * 2.4, uTime * 0.45)) * 0.055 + snoise(vec3(p * 6.0, uTime * 0.8)) * 0.018;
  float rc = uCover * maxR;
  float rr = uReveal * maxR;
  float aa = 1.5 / uRes.y;
  float inCover = 1.0 - smoothstep(rc - aa, rc + aa, d + n);
  float outHole = uReveal <= 0.0 ? 1.0 : smoothstep(rr - aa, rr + aa, d + n * 1.4);
  float m = inCover * outHole;
  if (m <= 0.001) { gl_FragColor = vec4(0.0); return; }

  // 색: 가운데는 밝은 원액, 바깥쪽은 깊은 브랜드 초록
  vec3 liquid = mix(vec3(0.835, 0.796, 0.569), vec3(0.247, 0.639, 0.357), uTint);
  vec3 accent = mix(vec3(0.831, 0.816, 0.416), vec3(0.42, 0.72, 0.45), uTint);
  vec3 deep = vec3(0.0, 0.31, 0.17);
  float g = clamp(d / maxR, 0.0, 1.0);
  vec3 col = mix(liquid, accent, smoothstep(0.0, 0.45, g + n * 2.0));
  col = mix(col, deep, smoothstep(0.35, 1.0, g + n * 1.5) * 0.85);
  // 코스틱 (물 속 빛 무늬)
  float c1 = snoise(vec3(p * 7.0 + vec2(uTime * 0.15, 0.0), uTime * 0.5));
  float caus = 1.0 - smoothstep(0.0, 0.07, abs(c1));
  col += caus * 0.16 * vec3(1.0, 0.98, 0.85);
  // 경계 하이라이트 라인
  float e1 = exp(-abs(d + n - rc) * uRes.y * 0.045);
  float e2 = uReveal > 0.0 ? exp(-abs(d + n * 1.4 - rr) * uRes.y * 0.045) : 0.0;
  col += (e1 + e2) * 0.55 * vec3(1.0, 0.99, 0.9);
  gl_FragColor = vec4(col * m, m);
}
`;
