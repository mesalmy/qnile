/* QNile Project Studio — 3D board (three.js, no build step) */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const STUDIO_ROOT = document.querySelector('[data-studio]');
const IS_AR = !!(STUDIO_ROOT && STUDIO_ROOT.getAttribute('data-lang') === 'ar');
const L = (en, ar) => (IS_AR ? ar : en);
const FAMILY_AR = { 'Linear luminaire': 'وحدة إضاءة خطية', 'Wall washer': 'غاسل جداري', 'Point light': 'إضاءة نقطية',
  'Mesh screen': 'شاشة شبكية', 'Wall lamp': 'وحدة حائطية', 'Pathway light': 'إضاءة ممرات',
  'Guardrail light': 'إضاءة درابزين', 'Window light': 'إضاءة نوافذ', 'Projector light': 'كاشف ضوئي', 'Projector': 'كاشف ضوئي' };
const COLOUR_AR = { warm: 'أبيض دافئ', neutral: 'أبيض محايد', cool: 'أبيض بارد', cyan: 'سماوي',
  blue: 'أزرق', violet: 'بنفسجي', magenta: 'أرجواني', amber: 'كهرماني' };
const famLabel = (f) => (IS_AR ? (FAMILY_AR[f] || f) : f);
const colLabel = (k) => (IS_AR ? (COLOUR_AR[k] || k) : ((PALETTE[k] || PALETTE.warm).label));

const PALETTE = {
  warm: { hex: '#ffcf9b', label: 'Warm white' },
  neutral: { hex: '#fff3e4', label: 'Neutral white' },
  cool: { hex: '#e6f2ff', label: 'Cool white' },
  cyan: { hex: '#3ce0d0', label: 'Cyan' },
  blue: { hex: '#3f7bff', label: 'Blue' },
  violet: { hex: '#a86bff', label: 'Violet' },
  magenta: { hex: '#ff5f96', label: 'Magenta' },
  amber: { hex: '#ffa53c', label: 'Amber' }
};

const root = document.querySelector('[data-studio]');
if (root) boot();

function boot() {
  const stageEl = root.querySelector('[data-stage3d]');
  const canvas = root.querySelector('.stage-canvas');
  const emptyEl = root.querySelector('.stage-empty');
  const picker = root.querySelector('.picker');
  const basket = root.querySelector('.basket');
  const counters = root.querySelectorAll('[data-count]');
  const specOut = root.querySelector('[data-spec]');
  const shareBtn = root.querySelector('[data-share]');
  const copyBtn = root.querySelector('[data-copy]');
  const dlBtn = root.querySelector('[data-download]');
  const mailBtn = root.querySelector('[data-mail]');
  const clearBtn = root.querySelector('[data-clear]');
  const swatches = root.querySelectorAll('.sw');

  const isMobile = window.matchMedia('(max-width: 760px)').matches;
  const MAX_LIGHTS = 8;

  let items = [];      // { code, qty, colour }
  let selected = null;
  let activeColour = 'warm';

  /* ---------------- three.js scene ---------------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04060b);
  scene.fog = new THREE.FogExp2(0x04060b, 0.055);

  const camera = new THREE.PerspectiveCamera(46, 4 / 3, 0.1, 120);
  camera.position.set(1.5, 1.55, 11.4);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(-0.2, 3.3, -4.6);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.enablePan = false;
  controls.minDistance = 4.5;
  controls.maxDistance = 15;
  controls.minPolarAngle = Math.PI * 0.28;
  controls.maxPolarAngle = Math.PI * 0.53;
  controls.minAzimuthAngle = -Math.PI * 0.42;
  controls.maxAzimuthAngle = Math.PI * 0.42;
  controls.rotateSpeed = 0.55;

  /* room */
  function stoneTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = 138 + Math.random() * 34;
      img.data[i] = n; img.data[i + 1] = n * 1.01; img.data[i + 2] = n * 1.06; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    ctx.strokeStyle = 'rgba(20,24,30,0.55)';
    ctx.lineWidth = 1;
    for (let y = 0; y < 256; y += 32) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(256, y + 0.5); ctx.stroke(); }
    // staggered vertical joints, two courses offset, so it reads as coursed stone
    for (let row = 0; row < 8; row++) {
      const off = row % 2 ? 32 : 0;
      for (let x = off; x < 256; x += 64) {
        ctx.beginPath(); ctx.moveTo(x + 0.5, row * 32); ctx.lineTo(x + 0.5, row * 32 + 32); ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 6);
    tex.anisotropy = 4;
    return tex;
  }
  const stone = stoneTexture();
  const WALL_Z = -4.8;
  // photographic backdrop: a real dark plaster wall, so the light lands on texture instead of a procedural grid
  // resolve against this script so the module works at / and /ar/
  const A = new URL('.', import.meta.url).href;
  const T = f => A + 'img/' + f;
  const photo = new THREE.TextureLoader().load(T('studio-facade.jpg'));
  photo.colorSpace = THREE.SRGBColorSpace;
  const wallMat = new THREE.MeshBasicMaterial({ map: photo, color: 0xd6dbe2 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(19.5, 13), wallMat);
  wall.position.set(0, 3.2, WALL_Z);
  scene.add(wall);

  const floorMat = new THREE.MeshStandardMaterial({ color: 0x141920, map: stone, roughness: 0.34, metalness: 0.42 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -4);
  scene.add(floor);

  // side walls give the room depth without closing it in
  const sideMat = new THREE.MeshStandardMaterial({ color: 0x090c11, roughness: 0.97, metalness: 0.02 });
  [-9.5, 9.5].forEach((x) => {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(30, 18), sideMat);
    s.position.set(x, 9, -4);
    s.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2;
    scene.add(s);
  });

  // faint ambient so the room reads as a space, not a void
  scene.add(new THREE.AmbientLight(0x2a3546, 0.14));
  const rim = new THREE.DirectionalLight(0x35506e, 0.55);
  rim.position.set(-6, 9, 6);
  scene.add(rim);

  const fixtureGroup = new THREE.Group();
  scene.add(fixtureGroup);

  /* post: bloom so light reads as light */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.38, 0.62, 0.80);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  function resize() {
    const rect = stageEl.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width));
    const h = Math.max(280, Math.round(rect.height));
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    // frame the room for the shape of the screen: taller viewports need to stand further back
    if (camera.aspect < 0.95) {
      camera.fov = 62;
      camera.position.set(1.0, 2.15, 13.3);
    } else {
      camera.fov = 46;
      camera.position.set(1.5, 1.55, 11.4);
    }
    camera.updateProjectionMatrix();
    controls.update();
  }
  new ResizeObserver(resize).observe(stageEl);
  resize();

  const clock = new THREE.Clock();
  let running = true;
  function tick() {
    if (!running) return;
    const t = clock.getElapsedTime();
    controls.update();
    // a slow breath on the light so the scene feels alive, not static
    const breathe = 0.94 + Math.sin(t * 0.6) * 0.06;
    fixtureGroup.children.forEach((g) => {
      if (g.userData.light) g.userData.light.intensity = g.userData.baseIntensity * breathe;
    });
    composer.render();
    requestAnimationFrame(tick);
  }
  tick();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { running = false; }
    else if (!running) { running = true; tick(); }
  });

  /* ---------------- fixture geometry ---------------- */
  const metal = new THREE.MeshStandardMaterial({ color: 0x1b1f26, roughness: 0.42, metalness: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0e1116, roughness: 0.6, metalness: 0.5 });

  function bodyGeometry(code, family) {
    if (family === 'Projector') return new THREE.CylinderGeometry(0.115, 0.10, 0.46, 24);
    if (family === 'Linear luminaire') return new THREE.BoxGeometry(1.5, 0.07, 0.085);
    if (family === 'Wall washer') return new THREE.BoxGeometry(1.5, 0.13, 0.13);
    if (family === 'Point light') return new THREE.SphereGeometry(0.12, 20, 16);
    if (family === 'Mesh screen') return new THREE.BoxGeometry(0.55, 0.42, 0.035);
    if (family === 'Pathway light') return new THREE.CylinderGeometry(0.14, 0.16, 0.11, 20);
    if (family === 'Guardrail light') return new THREE.BoxGeometry(0.48, 0.09, 0.09);
    if (family === 'Window light') return new THREE.BoxGeometry(0.42, 0.09, 0.08);
    return new THREE.BoxGeometry(0.16, 0.16, 0.16);
  }

  // bracket / mount so a fixture reads as hardware, not a floating shape
  function bracketFor(family, y) {
    const g = new THREE.Group();
    if (family === 'Projector') {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.06), metal);
      arm.position.set(0, -0.2, 0.02); g.add(arm);
      const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 8, 24, Math.PI), metal);
      yoke.rotation.y = Math.PI / 2; yoke.position.set(0, 0.02, 0); g.add(yoke);
    } else if (family === 'Linear luminaire' || family === 'Wall washer' || family === 'Guardrail light' || family === 'Window light') {
      [-0.55, 0.55].forEach((dx) => {
        const stem = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.26, 0.035), metal);
        stem.position.set(dx, -0.18, 0); g.add(stem);
      });
    } else {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.05, 20), metal);
      base.position.y = -0.12; g.add(base);
    }
    return g;
  }

  function glowTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }
  const glowMap = glowTexture();

  // the real product photographs, with their white studio background keyed out
  const cutoutCache = new Map();
  function cutoutTexture(src) {
    if (cutoutCache.has(src)) return cutoutCache.get(src);
    const tex = new THREE.Texture();
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData.ready = [];
    cutoutCache.set(src, tex);
    const img = new Image();
    img.onload = () => {
      tex.image = img;
      tex.needsUpdate = true;
      tex.userData.ready.forEach((fn) => fn(img.width, img.height));
    };
    img.src = src;
    return tex;
  }

  const coneVertex = `
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vV;
    varying vec3 vWorld;
    void main(){
      vUv = uv;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vV = -mv.xyz;
      vN = normalize(normalMatrix * normal);
      vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * mv;
    }`;
  const coneFragment = `
    uniform vec3 uColor;
    uniform float uOpacity;
    uniform sampler2D uPhoto;
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vV;
    varying vec3 vWorld;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      float along = 1.0 - clamp(vUv.y, 0.0, 1.0);   // 0 at the aperture, 1 at the wall
      float axial = pow(1.0 - along, 1.6) * smoothstep(0.0, 0.05, along) * (1.0 - smoothstep(0.78, 1.0, along));
      float facing = abs(dot(normalize(vN), normalize(vV)));
      float edge = smoothstep(0.02, 0.55, facing);
      float grain = mix(0.55, 1.15, hash(gl_FragCoord.xy * 0.65));
      float a = axial * edge * grain * uOpacity;

      // screen-space break: near the wall the beam is modulated by what the photograph
      // shows there, so it lights the glass and dies on the mullions instead of painting over them
      vec2 wuv = vec2((vWorld.x + 9.75) / 19.5, (vWorld.y - 3.2 + 6.5) / 13.0);
      float inside = step(0.0, wuv.x) * step(wuv.x, 1.0) * step(0.0, wuv.y) * step(wuv.y, 1.0);
      float L = dot(texture2D(uPhoto, clamp(wuv, 0.002, 0.998)).rgb, vec3(0.299, 0.587, 0.114));
      float nearWall = smoothstep(${WALL_Z} + 2.4, ${WALL_Z} + 0.25, vWorld.z);
      float mod = mix(1.0, clamp(L * 2.7, 0.16, 1.9), nearWall * inside);
      a *= mod;

      gl_FragColor = vec4(uColor, a);
    }`;

  function buildFixture(entry, index, total) {
    const meta = model(entry.code);
    const group = new THREE.Group();

    const spacing = Math.min(1.75, 8.6 / Math.max(total, 1));
    const x = (index - (total - 1) / 2) * spacing;
    const z = 1.9;
    const y = 0.12;
    group.position.set(x, y, z);

    const bodyMat = new THREE.MeshBasicMaterial({ map: cutoutTexture(meta.img), transparent: true, depthWrite: false, opacity: 0.96 });
    const body = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), bodyMat);
    body.position.set(0, 0.45, 0.06);
    const fit = (iw, ih) => {
      if (!iw || !ih) return;
      const ar = ih / iw;                    // height / width
      let w = 1.9, hgt = 1.9 * ar;
      if (ar > 0.72) { hgt = 1.38; w = 1.38 / ar; }   // tall models fit the height, not the width
      body.scale.set(w / 1.9, hgt / 1.9, 1);
      body.position.y = 0.05 + hgt / 2;
    };
    if (bodyMat.map.image && bodyMat.map.image.width) fit(bodyMat.map.image.width, bodyMat.map.image.height);
    else bodyMat.map.userData.ready.push(fit);
    group.add(body);

    // contact shadow: a soft dark ellipse under the fixture so it belongs on the floor
    const shadow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowMap, color: 0x000000, transparent: true, opacity: 0.75, depthWrite: false
    }));
    shadow.scale.set(1.5, 0.42, 1);
    shadow.position.set(0, -0.12, 0.02);
    group.add(shadow);

    const colour = new THREE.Color(PALETTE[entry.colour].hex);

    // aperture: the emissive point the bloom picks up
    const aperture = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10),
      new THREE.MeshBasicMaterial({ color: colour }));
    aperture.position.set(0, meta.family === 'Projector' ? 0.3 : 0.06, 0);
    const lensRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.085, 0.022, 10, 26),
      new THREE.MeshStandardMaterial({ color: 0x1b1f26, roughness: 0.45, metalness: 0.85 }));
    lensRing.rotation.x = Math.PI / 2;
    lensRing.position.copy(aperture.position);
    lensRing.position.y += 0.02;
    group.add(lensRing);
    group.add(aperture);

    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowMap, color: colour, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.75
    }));
    halo.scale.set(0.55, 0.55, 1);
    halo.position.copy(aperture.position);
    group.add(halo);

    // aim point on the wall, spread so several fixtures do not stack on one spot
    const target = new THREE.Vector3(x * 0.94, 3.5, WALL_Z + 0.05);
    const from = new THREE.Vector3(x, y + 0.08, z);
    const dir = target.clone().sub(from);
    const length = dir.length();
    const angle = Math.min(THREE.MathUtils.degToRad(meta.angle), 1.15);

    // volumetric cone, apex at the fixture: a tight core plus a wide spill, so the
    // beam has a soft edge instead of reading as a solid tube
    const radius = Math.max(0.16, Math.min(Math.tan(angle / 2) * length, 1.05));
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize());
    const cones = [];
    [[radius, 0.055], [radius * 1.9, 0.019]].forEach(([r, op]) => {
      const g = new THREE.ConeGeometry(r, length, 36, 1, true);
      g.translate(0, -length / 2, 0);              // apex at origin, opens downward
      const mat = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: colour }, uOpacity: { value: op }, uPhoto: { value: photo } },
        vertexShader: coneVertex,
        fragmentShader: coneFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
      const c = new THREE.Mesh(g, mat);
      c.position.copy(from);
      c.quaternion.copy(q);
      c.renderOrder = 2;
      group.add(c);
      cones.push(c);
    });
    const cone = cones[0];

    // real light, only up to the cap, so the wall is genuinely lit and accumulates
    // the pool the beam lands in, at the beam's own end point, additive so overlaps add like light
    const pool = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowMap, color: colour, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, opacity: 0.55
    }));
    const poolSize = 0.5 + Math.tan(angle / 2) * length * 1.35;
    // grazing wash: taller than wide, the way light climbs a surface
    pool.scale.set(poolSize * 0.78, poolSize * 1.55, 1);
    pool.position.copy(target).add(new THREE.Vector3(0, 0, 0.06));
    scene.add(pool);
    group.userData.pool = pool;

    const realLights = 99;
    if (realLights < MAX_LIGHTS) {
      const spot = new THREE.SpotLight(colour, 1, 0, Math.min(angle * 1.15, 1.4), 1.0, 1.15);
      spot.position.copy(from);
      spot.target.position.copy(target);
      scene.add(spot.target);
      group.add(spot);
      const intensity = Math.min(620, Math.max(90, meta.power * 7));
      spot.intensity = intensity;
      group.userData.light = spot;
      group.userData.baseIntensity = intensity;
      group.userData.spotTarget = spot.target;
    }


    group.userData.cone = cone;
    return group;
  }

  function clearFixtures() {
    fixtureGroup.children.slice().forEach((g) => {
      const spot = g.userData.light;
      if (spot) {
        if (spot.target) scene.remove(spot.target);
        spot.dispose && spot.dispose();
      }
      if (g.userData.pool) { scene.remove(g.userData.pool); g.userData.pool.material.dispose(); }
      g.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else o.material.dispose();
        }
      });
      fixtureGroup.remove(g);
    });
  }

  function rebuildScene() {
    clearFixtures();
    const total = items.length;
    items.forEach((entry, i) => {
      const g = buildFixture(entry, i, total);
      g.userData.code = entry.code;
      fixtureGroup.add(g);
    });
    emptyEl.style.display = total ? 'none' : 'grid';
  }

  /* ---------------- range data from the picker ---------------- */
  function model(code) {
    const btn = picker.querySelector('[data-code="' + code + '"]');
    if (!btn) return null;
    return {
      code,
      family: btn.getAttribute('data-family'),
      power: parseFloat(btn.getAttribute('data-power')) || 1,
      angle: parseFloat(btn.getAttribute('data-angle')) || 45,
      img: btn.getAttribute('data-img'),
      pn: btn.getAttribute('data-pn'),
      spec: btn.getAttribute('data-spec')
    };
  }

  /* ---------------- basket + spec list ---------------- */
  function specText() {
    const lines = [L('QNile — project selection', 'QNile — اختيار مشروع'), new Date().toISOString().slice(0, 10), ''];
    if (!items.length) lines.push(L('(no fixtures selected)', '(لم تُختَر وحدات)'));
    items.forEach((it) => {
      const m = model(it.code);
      const col = PALETTE[it.colour] || PALETTE.warm;
      lines.push(m.code + '  ×' + it.qty + '   ' + m.pn + '   ' + famLabel(m.family) + '   ' + m.spec + '   ' + L('light: ', 'اللون: ') + colLabel(it.colour));
    });
    const total = items.reduce((s, i) => s + i.qty, 0);
    lines.push('', L('Total fixtures: ', 'إجمالي الوحدات: ') + total,
      L('Visual simulation only, not a photometric calculation. Specifications from the QNile product catalogue.',
        'محاكاة بصرية فقط، وليست حسابًا ضوئيًا. المواصفات من كتالوج منتجات QNile.'));
    return lines.join('\n');
  }

  function renderBasket() {
    basket.innerHTML = '';
    if (!items.length) {
      basket.innerHTML = '<div style="padding:18px 14px;font-family:var(--mono);font-size:.62rem;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)">' + L('Nothing on the board yet', 'لا شيء على اللوحة بعد') + '</div>';
    }
    items.forEach((it) => {
      const m = model(it.code);
      const col = PALETTE[it.colour] || PALETTE.warm;
      const row = document.createElement('div');
      row.className = 'basket-row' + (selected === it ? ' is-sel' : '');
      row.innerHTML =
        '<img src="' + m.img + '" alt=""><div><div class="n">' + m.code + '</div>' +
        '<div class="m"><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:' + col.hex + ';margin-right:6px;vertical-align:middle"></span>' +
        famLabel(m.family) + ' · ' + colLabel(it.colour) + '</div></div>' +
        '<div class="qty"><button data-dec aria-label="أنقص واحدًا">−</button><span class="v">' + it.qty + '</span><button data-inc aria-label="أضف واحدًا">+</button><button data-del aria-label="احذف الوحدة" style="margin-left:4px">×</button></div>';
      row.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        selected = it; renderAll();
      });
      row.querySelector('[data-inc]').addEventListener('click', (e) => {
        e.stopPropagation(); it.qty = Math.min(999, it.qty + 1); renderAll();
      });
      row.querySelector('[data-dec]').addEventListener('click', (e) => {
        e.stopPropagation();
        it.qty -= 1;
        if (it.qty < 1) items = items.filter((o) => o !== it);
        renderAll();
      });
      row.querySelector('[data-del]').addEventListener('click', (e) => {
        e.stopPropagation();
        items = items.filter((o) => o !== it);
        if (selected === it) selected = null;
        renderAll();
      });
      basket.appendChild(row);
    });
    const total = items.reduce((s, i) => s + i.qty, 0);
    counters.forEach((c) => {
      c.textContent = IS_AR ? (items.length + ' موديل · ' + total + ' وحدة')
        : (items.length + ' model' + (items.length === 1 ? '' : 's') + ' · ' + total + ' fixture' + (total === 1 ? '' : 's'));
    });
    specOut.value = specText();
  }

  function encodeState(list) {
    if (!list.length) return '';
    const s = list.map((i) => i.code + ':' + i.qty + ':' + i.colour).join(',');
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decodeState(h) {
    try {
      const s = atob(h.replace(/-/g, '+').replace(/_/g, '/'));
      return s.split(',').map((part) => {
        const p = part.split(':');
        return { code: p[0], qty: Math.max(1, parseInt(p[1], 10) || 1), colour: p[2] || 'warm' };
      }).filter((i) => !!model(i.code));
    } catch (e) { return []; }
  }
  function save() {
    try { localStorage.setItem('qnile.studio', JSON.stringify(items)); } catch (e) {}
    const hash = encodeState(items);
    history.replaceState(null, '', hash ? '#s=' + hash : location.pathname + location.search);
  }

  function renderAll() {
    rebuildScene();
    renderBasket();
    save();
  }

  /* ---------------- events ---------------- */
  picker.querySelectorAll('button[data-code]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const code = btn.getAttribute('data-code');
      const found = items.filter((i) => i.code === code)[0];
      if (found) { found.qty += 1; selected = found; }
      else {
        const entry = { code, qty: 1, colour: activeColour };
        items.push(entry); selected = entry;
      }
      renderAll();
      toast(code + L(' added', ' أُضيفت'));
    });
  });

  swatches.forEach((sw) => {
    sw.addEventListener('click', () => {
      activeColour = sw.getAttribute('data-colour');
      swatches.forEach((s) => s.setAttribute('aria-pressed', s === sw ? 'true' : 'false'));
      if (selected && items.indexOf(selected) > -1) {
        selected.colour = activeColour;
        renderAll();
      }
      toast(L('Colour: ', 'اللون: ') + colLabel(activeColour));
    });
  });

  copyBtn && copyBtn.addEventListener('click', () => {
    const text = specText();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast(L('Spec list copied', 'تم نسخ القائمة')), () => toast(L('Copy failed', 'تعذّر النسخ')));
    } else { specOut.select(); document.execCommand('copy'); toast(L('Spec list copied', 'تم نسخ القائمة')); }
  });

  dlBtn && dlBtn.addEventListener('click', () => {
    const blob = new Blob([specText()], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'qnile-selection.txt';
    document.body.appendChild(a); a.click(); a.remove();
    toast(L('Selection downloaded', 'تم تنزيل القائمة'));
  });

  shareBtn && shareBtn.addEventListener('click', () => {
    const url = location.href;
    if (navigator.share) navigator.share({ title: 'QNile selection', url }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => toast(L('Link copied', 'تم نسخ الرابط')), () => toast(L('Copy failed', 'تعذّر النسخ')));
    else toast(L('Copy the address bar to share', 'انسخ رابط الصفحة للمشاركة'));
  });

  mailBtn && mailBtn.addEventListener('click', () => {
    location.href = 'mailto:mesalmy@qnile.com?subject=' + encodeURIComponent('QNile selection') + '&body=' + encodeURIComponent(specText());
  });

  clearBtn && clearBtn.addEventListener('click', () => { items = []; selected = null; renderAll(); toast(L('Board cleared', 'تم مسح اللوحة')); });

  /* ---------------- toast ---------------- */
  let toastEl = document.querySelector('.toast');
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'toast';
    document.body.appendChild(toastEl);
  }
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  /* ---------------- initial state ---------------- */
  const fromHash = location.hash.indexOf('#s=') === 0 ? decodeState(location.hash.slice(3)) : [];
  if (fromHash.length) items = fromHash;
  else {
    try {
      const saved = JSON.parse(localStorage.getItem('qnile.studio') || '[]');
      if (Array.isArray(saved)) items = saved.filter((i) => !!model(i.code));
    } catch (e) {}
  }
  renderAll();
}
