/* QNile — the media facade: as the page scrolls, the windows of a real night
   elevation light up in a wave, then a colour sweep, then settle into one scene.
   Cursor movement bends the wave. Reduced motion gets a still of the settled scene. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';

const host = document.querySelector('[data-world]');
if (host) init(host);

function init(host) {
  const canvas = host.querySelector('.world-canvas');
  const steps = Array.from(host.querySelectorAll('.world-step'));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
  } catch (e) { return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const photo = new THREE.TextureLoader().load('assets/img/studio-facade.jpg');
  photo.colorSpace = THREE.SRGBColorSpace;
  photo.minFilter = THREE.LinearFilter;
  photo.generateMipmaps = false;

  const uniforms = {
    uPhoto: { value: photo },
    uProgress: { value: 0 },
    uTime: { value: 0 },
    uMouse: { value: new THREE.Vector2(0, 0) },
    uCover: { value: new THREE.Vector2(1, 1) },
    uOffset: { value: new THREE.Vector2(0, 0) }
  };

  const vertexShader = `
    varying vec2 vUv;
    void main(){
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }`;

  const fragmentShader = `
    uniform sampler2D uPhoto;
    uniform float uProgress;
    uniform float uTime;
    uniform vec2 uMouse;
    uniform vec2 uCover;
    uniform vec2 uOffset;
    varying vec2 vUv;

    void main(){
      vec2 uv = vUv * uCover + uOffset;
      vec3 base = texture2D(uPhoto, uv).rgb;
      float L = dot(base, vec3(0.299, 0.587, 0.114));
      float win = smoothstep(0.050, 0.200, L);   // the glazing, against the stone

      float p = clamp(uProgress, 0.0, 1.0);
      float wA = 1.0 - smoothstep(0.22, 0.34, p);                                // a wave climbing
      float wB = smoothstep(0.22, 0.34, p) * (1.0 - smoothstep(0.58, 0.70, p));  // a colour sweep
      float wC = smoothstep(0.58, 0.70, p);                                      // one settled scene

      float bend = uMouse.x * 0.20 + uMouse.y * 0.06;

      float front = mix(-0.05, 1.20, clamp(p / 0.40, 0.0, 1.0)) + 0.05 * sin(uTime * 0.33);
      float band = exp(-pow((uv.y - front + bend * 0.5) * 7.0, 2.0));
      float trail = exp(-pow((uv.y - front + 0.11) * 7.5, 2.0)) * 0.35;

      float sx = mix(-0.20, 1.20, clamp((p - 0.24) / 0.40, 0.0, 1.0)) + 0.06 * sin(uTime * 0.27);
      float sweep = exp(-pow((uv.x - sx + bend) * 3.0, 2.0));
      float ripple = 0.55 + 0.45 * sin((uv.y * 24.0) - uTime * 1.1);

      float shimmer = 0.88 + 0.12 * sin(uv.y * 30.0 + uTime * 1.2 + uMouse.x * 2.0);

      vec3 cA = vec3(0.62, 0.90, 1.00);
      vec3 cB = mix(vec3(0.25, 0.72, 1.00), vec3(1.00, 0.56, 0.24), smoothstep(0.0, 1.0, uv.x));
      vec3 cC = mix(vec3(0.80, 0.92, 1.00), vec3(1.00, 0.88, 0.72), smoothstep(0.15, 0.9, uv.y));

      vec3 light = cA * 0.30                                 // a floor of window light, so the elevation is never dark
                 + cA * (band * 1.35 + trail) * wA
                 + cB * sweep * ripple * wB * 1.55
                 + cC * shimmer * wC * 0.95;

      // inside the glazing, the photograph's interior detail is pulled out so the glass reads as
      // clean lit glass rather than a smeared picture; the stone keeps the real texture
      vec3 glassTone = vec3(0.030, 0.042, 0.052);
      vec3 surfaceCol = mix(base * (0.90 + 0.25 * (1.0 - uv.y)), glassTone, win * 0.85);
      float surface = 0.08 + 0.92 * win;
      vec3 col = surfaceCol + light * (surface * 1.95 + 0.06);
      col = max(col, base * 0.80);
      gl_FragColor = vec4(col, 1.0);
    }`;

  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));

  let target = 0, current = 0;
  let pTarget = { x: 0, y: 0 }, pointer = { x: 0, y: 0 };

  function progress() {
    const r = host.getBoundingClientRect();
    const total = r.height - window.innerHeight;
    if (total <= 0) return 0;
    return Math.min(1, Math.max(0, -r.top / total));
  }

  function resize() {
    const w = host.clientWidth || window.innerWidth;
    const h = host.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    const imgAspect = 1.5;                 // the photograph is 1800 x 1200
    const view = w / h;
    if (view > imgAspect) {                // wider than the photo: crop top and bottom
      uniforms.uCover.value.set(1, imgAspect / view);
      uniforms.uOffset.value.set(0, (1 - imgAspect / view) / 2);
    } else {                               // taller: crop the sides
      uniforms.uCover.value.set(view / imgAspect, 1);
      uniforms.uOffset.value.set((1 - view / imgAspect) / 2, 0);
    }
  }

  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', (e) => {
    pTarget.x = (e.clientX / window.innerWidth - 0.5) * 2;
    pTarget.y = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  let raf = 0;
  const clock = new THREE.Clock();
  function frame() {
    raf = requestAnimationFrame(frame);
    const t = clock.getElapsedTime();
    target = progress();
    current += (target - current) * 0.10;
    pointer.x += (pTarget.x - pointer.x) * 0.05;
    pointer.y += (pTarget.y - pointer.y) * 0.05;

    uniforms.uProgress.value = reduce ? 0.82 : current;
    uniforms.uTime.value = reduce ? 0 : t;
    uniforms.uMouse.value.set(pointer.x, pointer.y);

    steps.forEach((s, i) => {
      const span = 1 / steps.length;
      const d = Math.abs(current - (i + 0.5) * span) / span;
      const o = Math.max(0, Math.min(1, 1 - (d - 0.20) * 3.1));
      s.style.opacity = String(o);
      s.style.transform = `translateY(${(1 - o) * 16}px)`;
    });

    renderer.render(scene, camera);
  }

  resize();
  frame();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(raf);
    else { cancelAnimationFrame(raf); frame(); }
  });
}
