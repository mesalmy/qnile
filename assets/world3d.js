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

  // resolve texture URLs against this script, so the same module works at / and /ar/
  const A = new URL('.', import.meta.url).href;
  const T = f => A + 'img/' + f;
  const photo = new THREE.TextureLoader().load(T('studio-facade.jpg'));
  photo.colorSpace = THREE.SRGBColorSpace;
  photo.minFilter = THREE.LinearFilter;
  photo.generateMipmaps = false;

  const glassMap = new THREE.TextureLoader().load(T('facade-glass.png'));
  glassMap.colorSpace = THREE.NoColorSpace;
  glassMap.minFilter = THREE.LinearFilter;
  glassMap.generateMipmaps = false;
  const innerMap = new THREE.TextureLoader().load(T('facade-inner.png'));
  innerMap.colorSpace = THREE.NoColorSpace;
  innerMap.minFilter = THREE.LinearFilter;
  innerMap.generateMipmaps = false;
  const weightMap = new THREE.TextureLoader().load(T('facade-weight.png'));
  weightMap.colorSpace = THREE.NoColorSpace;
  weightMap.minFilter = THREE.LinearFilter;
  weightMap.generateMipmaps = false;
  const depthMap = new THREE.TextureLoader().load(T('facade-depth.png'));
  depthMap.colorSpace = THREE.NoColorSpace;
  depthMap.minFilter = THREE.LinearFilter;
  depthMap.generateMipmaps = false;
  const spillMap = new THREE.TextureLoader().load(T('facade-spill.png'));
  spillMap.colorSpace = THREE.NoColorSpace;
  spillMap.minFilter = THREE.LinearFilter;
  spillMap.generateMipmaps = false;

  const uniforms = {
    uPhoto: { value: photo },
    uGlass: { value: glassMap },
    uSpill: { value: spillMap },
    uInner: { value: innerMap },
    uDepth: { value: depthMap },
    uWeight: { value: weightMap },
    uProgress: { value: 0 },
    uNarrow: { value: 0 },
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
    uniform sampler2D uGlass;
    uniform sampler2D uSpill;
    uniform sampler2D uInner;
    uniform sampler2D uDepth;
    uniform sampler2D uWeight;
    uniform float uProgress;
    uniform float uNarrow;
    uniform float uTime;
    uniform vec2 uMouse;
    uniform vec2 uCover;
    uniform vec2 uOffset;
    varying vec2 vUv;

    void main(){
      vec2 uv = vUv * uCover + uOffset;
      float p = clamp(uProgress, 0.0, 1.0);

      // a slow push down the elevation, so scrolling travels along the building
      // on a phone the cover fit already crops to about one and a half bays, so the push
      // is reversed there: the frame opens up instead of closing in, which keeps the
      // mullion between two openings in view rather than one pane filling the screen
      float zoom = mix(1.0 + 0.22 * p, 1.0 - 0.06 * p, uNarrow);
      vec2 tuv = (uv - 0.5) / zoom + 0.5 + vec2(0.0, -0.06 * p);

      vec3 base = texture2D(uPhoto, tuv).rgb;
      float L = dot(base, vec3(0.299, 0.587, 0.114));

      // the panes come from a mask cut off this same photograph (assets/img/facade-glass.png),
      // sampled in the same coordinates as the photo, so they can never drift out of register
      float glass = smoothstep(0.35, 0.65, texture2D(uGlass, tuv).r);
      float spill = texture2D(uSpill, tuv).r;
      // how far inside a pane this point is: light falls away toward the frame, so the
      // pane is lit from its own fitting instead of being filled like a flat panel
      float inner = texture2D(uInner, tuv).r;
      // the room behind the glass: light lands on what is actually inside the window
      // (ceilings, reveals, floors) and stays off the dark frames
      float depth = texture2D(uDepth, tuv).r;
      // not every pane carries the same intensity: a designed installation has one or two
      // panes doing the work and the rest sitting back
      float paneW = texture2D(uWeight, tuv).r;

      float wA = 1.0 - smoothstep(0.22, 0.34, p);
      float wB = smoothstep(0.22, 0.34, p) * (1.0 - smoothstep(0.58, 0.70, p));
      float wC = smoothstep(0.58, 0.70, p);

      float bend = uMouse.x * 0.16 + uMouse.y * 0.05;
      float front = mix(-0.05, 1.20, clamp(p / 0.40, 0.0, 1.0)) + 0.05 * sin(uTime * 0.33);
      float band = exp(-pow((tuv.y - front + bend * 0.5) * 15.0, 2.0));
      float trail = exp(-pow((tuv.y - front + 0.075) * 11.0, 2.0)) * 0.16;

      float sx = mix(-0.20, 1.20, clamp((p - 0.24) / 0.40, 0.0, 1.0)) + 0.06 * sin(uTime * 0.27);
      float sweep = exp(-pow((tuv.x - sx + bend) * 5.5, 2.0));
      float ripple = 0.65 + 0.35 * sin((tuv.y * 22.0) - uTime * 1.1);
      float shimmer = 0.92 + 0.08 * sin(tuv.y * 26.0 + uTime * 1.2 + uMouse.x * 2.0);

      vec3 cA = vec3(0.44, 0.80, 1.00);
      vec3 cB = mix(vec3(0.28, 0.74, 1.00), vec3(1.00, 0.60, 0.30), smoothstep(0.0, 1.0, tuv.x));
      vec3 cC = mix(vec3(0.82, 0.93, 1.00), vec3(1.00, 0.90, 0.76), smoothstep(0.15, 0.9, tuv.y));

      vec3 light = cA * 0.018
                 + cA * (band * 0.95 + trail) * wA
                 + cB * sweep * ripple * wB * 0.85
                 + cC * shimmer * wC * 0.46;

      // the stone keeps the photograph's own texture and stays dark; the panes take the light,
      // and a little of it falls on the stone beside the glass so the wash does not stop at the pane edge
      // nothing is drawn on top of the photograph. The window pixels are modulated in
      // place: the photograph's own interior detail decides where the light lands, so
      // the room and its reflections come through and the mullions stay the photo's own.
      float paneLight = glass * inner * depth * (0.35 + 0.95 * paneW);
      vec3 col = base * (0.97 + 0.05 * (1.0 - tuv.y));
      col += base * light * paneLight * 1.9;
      col += base * light * spill * 0.55;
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
    uniforms.uNarrow.value = w < 700 ? 1 : 0;
    const imgAspect = 1.5;                 // the photograph is 1800 x 1200
    const view = w / h;
    if (w < 700) {
      // a phone is tall and narrow: sample the part of the photograph that holds three
      // openings and the stone between them, so the section never becomes one window
      uniforms.uCover.value.set(0.26, 0.80);
      uniforms.uOffset.value.set(0.34, 0.10);
    } else if (view > imgAspect) {         // wider than the photo: crop top and bottom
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
      const o = Math.max(0, Math.min(1, 1 - (d - 0.16) * 4.4));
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
