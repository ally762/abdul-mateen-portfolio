/* Hero — interactive particle orb (Three.js) */
import * as THREE from 'three';

const canvas = document.getElementById('heroCanvas');
const hero = document.querySelector('.hero');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 760px)').matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
} catch (e) {
  document.documentElement.classList.add('no-webgl');
}
if (renderer) init();

function init() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 9);

  const group = new THREE.Group();
  scene.add(group);

  /* ---- Orb of particles (fibonacci sphere) ---- */
  const COUNT = small ? 9000 : 20000;
  const pos = new Float32Array(COUNT * 3);
  const rand = new Float32Array(COUNT);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < COUNT; i++) {
    const y = 1 - (i / (COUNT - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = golden * i;
    pos[i * 3] = Math.cos(th) * r;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = Math.sin(th) * r;
    rand[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aRand', new THREE.BufferAttribute(rand, 1));

  const noise = /* glsl */`
    vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
    vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
    vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
    vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
    float snoise(vec3 v){
      const vec2 C=vec2(1.0/6.0,1.0/3.0);
      const vec4 D=vec4(0.0,0.5,1.0,2.0);
      vec3 i=floor(v+dot(v,C.yyy));
      vec3 x0=v-i+dot(i,C.xxx);
      vec3 g=step(x0.yzx,x0.xyz);
      vec3 l=1.0-g;
      vec3 i1=min(g.xyz,l.zxy);
      vec3 i2=max(g.xyz,l.zxy);
      vec3 x1=x0-i1+C.xxx;
      vec3 x2=x0-i2+C.yyy;
      vec3 x3=x0-D.yyy;
      i=mod289(i);
      vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
      float n_=0.142857142857;
      vec3 ns=n_*D.wyz-D.xzx;
      vec4 j=p-49.0*floor(p*ns.z*ns.z);
      vec4 x_=floor(j*ns.z);
      vec4 y_=floor(j-7.0*x_);
      vec4 x=x_*ns.x+ns.yyyy;
      vec4 y=y_*ns.x+ns.yyyy;
      vec4 h=1.0-abs(x)-abs(y);
      vec4 b0=vec4(x.xy,y.xy);
      vec4 b1=vec4(x.zw,y.zw);
      vec4 s0=floor(b0)*2.0+1.0;
      vec4 s1=floor(b1)*2.0+1.0;
      vec4 sh=-step(h,vec4(0.0));
      vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
      vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
      vec3 p0=vec3(a0.xy,h.x);
      vec3 p1=vec3(a0.zw,h.y);
      vec3 p2=vec3(a1.xy,h.z);
      vec3 p3=vec3(a1.zw,h.w);
      vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
      p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
      vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
      m=m*m;
      return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
    }`;

  const uniforms = {
    uTime: { value: 0 },
    uIntro: { value: reduced ? 1 : 0 },
    uEnergy: { value: 0 },
    uFade: { value: 1 },
    uSize: { value: small ? 30 : 26 },
    uPixelRatio: { value: renderer.getPixelRatio() },
    uColorA: { value: new THREE.Color('#d4ff3f') },
    uColorB: { value: new THREE.Color('#f2f0ea') },
    uColorC: { value: new THREE.Color('#7a5cff') },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float uTime, uIntro, uEnergy, uSize, uPixelRatio;
      attribute float aRand;
      varying float vDisp;
      varying float vFront;
      ${noise}
      void main() {
        vec3 n = normalize(position);
        float t = uTime;
        float d = snoise(n * 1.35 + vec3(t * 0.16, t * 0.11, -t * 0.09)) * (0.30 + uEnergy * 0.28)
                + snoise(n * 3.4 - vec3(t * 0.22)) * 0.07;
        vec3 p = n * (1.0 + d);
        // intro: particles fly in from a scattered cloud
        float e = 1.0 - pow(1.0 - clamp(uIntro * 1.15 - aRand * 0.15, 0.0, 1.0), 3.0);
        vec3 scattered = n * (2.5 + aRand * 5.0) + vec3(sin(aRand * 40.0), cos(aRand * 31.0), sin(aRand * 17.0)) * 1.5;
        p = mix(scattered, p, e);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * uPixelRatio * (0.45 + aRand * 0.85) / -mv.z;
        vDisp = d;
        vec3 wn = normalize(mat3(modelMatrix) * n);
        vFront = 0.16 + 0.84 * smoothstep(-0.7, 0.9, wn.z);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColorA, uColorB, uColorC;
      uniform float uFade;
      varying float vDisp;
      varying float vFront;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.05, d);
        vec3 col = mix(uColorC, uColorB, smoothstep(-0.32, 0.02, vDisp));
        col = mix(col, uColorA, smoothstep(0.08, 0.34, vDisp));
        gl_FragColor = vec4(col, a * vFront * 0.85 * uFade);
      }`,
  });

  const orb = new THREE.Points(geo, material);
  group.add(orb);

  /* ---- Ambient dust ---- */
  const DUST = small ? 500 : 1200;
  const dpos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) {
    const r = 3 + Math.random() * 7;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    dpos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    dpos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
    dpos[i * 3 + 2] = r * Math.cos(ph) - 3;
  }
  const dgeo = new THREE.BufferGeometry();
  dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dmat = new THREE.PointsMaterial({ color: 0x9a978f, size: 0.022, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true });
  const dust = new THREE.Points(dgeo, dmat);
  scene.add(dust);

  /* ---- Layout ---- */
  let w = 0, h = 0;
  const base = new THREE.Vector3();
  let baseScale = 2.1;
  function resize() {
    w = hero.clientWidth; h = hero.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    const halfW = halfH * camera.aspect;
    if (camera.aspect > 1.05) {
      baseScale = Math.min(2.15, halfH * 0.78);
      base.set(halfW * 0.42, halfH * 0.18, 0);
    } else {
      baseScale = Math.min(1.6, halfW * 0.78);
      base.set(halfW * 0.3, halfH * 0.5, 0);
    }
    group.scale.setScalar(baseScale);
  }
  resize();
  window.addEventListener('resize', resize);

  /* ---- Interaction ---- */
  const mouse = { x: 0, y: 0, tx: 0, ty: 0, lx: 0, ly: 0 };
  window.addEventListener('pointermove', e => {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  let running = true;
  new IntersectionObserver(([en]) => { running = en.isIntersecting; if (running) loop(); }, { threshold: 0 }).observe(hero);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && running) loop(); });

  let started = document.body.classList.contains('loaded');
  window.addEventListener('app:ready', () => { started = true; });

  const clock = new THREE.Clock();
  let time = 0;
  let frameQueued = false;

  function render() {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!reduced) time += dt;
    uniforms.uTime.value = time;

    if (started && uniforms.uIntro.value < 1) uniforms.uIntro.value = Math.min(1, uniforms.uIntro.value + dt * 0.45);

    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;
    const speed = Math.hypot(mouse.tx - mouse.lx, mouse.ty - mouse.ly);
    mouse.lx = mouse.tx; mouse.ly = mouse.ty;
    uniforms.uEnergy.value += (Math.min(speed * 6, 1) - uniforms.uEnergy.value) * 0.04;

    const scroll = Math.min(window.scrollY / Math.max(h, 1), 1);
    uniforms.uFade.value = 1 - scroll * 0.85;

    orb.rotation.y = time * 0.08 + mouse.x * 0.45;
    orb.rotation.x = mouse.y * 0.3;
    group.position.set(base.x + mouse.x * 0.15, base.y - mouse.y * 0.1 + scroll * 2.2, 0);
    group.scale.setScalar(baseScale * (1 + scroll * 0.25));

    dust.rotation.y = time * 0.015 + mouse.x * 0.05;
    dust.rotation.x = mouse.y * 0.04;

    renderer.render(scene, camera);
  }

  function loop() {
    if (frameQueued) return;
    frameQueued = true;
    requestAnimationFrame(() => {
      frameQueued = false;
      if (!running || document.hidden) return;
      render();
      if (!reduced) loop();
    });
  }
  loop();
  if (reduced) window.addEventListener('app:ready', () => render());
}
