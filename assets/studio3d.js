/* QNile Project Studio — the photographed elevation (three.js, no build step).
   The building is a real photograph of a lit facade. The light is computed per fixture and
   written into the photograph's own pixels: the glass keeps its texture and the room behind it,
   the stone keeps its grain, and the light stops at the mullions.
   Visual simulation only, not a photometric calculation. */
import * as THREE from 'three';
import { buildPhoto, MAX_FIXTURES } from './studio-photo.js';

const STUDIO_ROOT = document.querySelector('[data-studio]');
const IS_AR = !!(STUDIO_ROOT && STUDIO_ROOT.getAttribute('data-lang') === 'ar');
const L = (en, ar) => (IS_AR ? ar : en);
const FAMILY_AR = { 'Linear luminaire': 'وحدة إضاءة خطية', 'Wall washer': 'غاسل جداري', 'Point light': 'إضاءة نقطية',
  'Mesh screen': 'شاشة شبكية', 'Wall lamp': 'وحدة حائطية', 'Pathway light': 'إضاءة ممرات',
  'Guardrail light': 'إضاءة درابزين', 'Window light': 'إضاءة نوافذ', 'Projector light': 'كاشف ضوئي', 'Projector': 'كاشف ضوئي' };
const COLOUR_AR = { warm: 'أبيض دافئ', neutral: 'أبيض محايد', cool: 'أبيض بارد', cyan: 'سماوي',
  blue: 'أزرق', violet: 'بنفسجي', magenta: 'أرجواني', amber: 'كهرماني' };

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
const famLabel = (f) => (IS_AR ? (FAMILY_AR[f] || f) : f);
const colLabel = (k) => (IS_AR ? (COLOUR_AR[k] || k) : ((PALETTE[k] || PALETTE.warm).label));

const root = STUDIO_ROOT;
if (root) boot();

function boot() {
  const stageEl = root.querySelector('[data-stage3d]');
  const canvas = root.querySelector('.stage-canvas');
  const emptyEl = root.querySelector('.stage-empty');
  const picker = root.querySelector('.picker');
  const basket = root.querySelector('.basket');
  const counters = root.querySelectorAll('[data-count]');
  const specOut = root.querySelector('[data-spec-out]');
  const configOut = root.querySelector('[data-config]');
  const colourHint = root.querySelector('[data-colour-hint]');
  const shareBtn = root.querySelector('[data-share]');
  const copyBtn = root.querySelector('[data-copy]');
  const dlBtn = root.querySelector('[data-download]');
  const mailBtn = root.querySelector('[data-mail]');
  const clearBtn = root.querySelector('[data-clear]');
  const swatches = root.querySelectorAll('.sw');
  const sceneBtns = root.querySelectorAll('[data-scene]');
  const mountSel = root.querySelector('[data-mount]');
  const heightEl = root.querySelector('[data-height]');
  const tiltEl = root.querySelector('[data-tilt]');

  const isMobile = window.matchMedia('(max-width: 760px)').matches;

  let items = [];      // { code, qty, colour }
  let selected = null;
  let activeColour = 'warm';
  let reveal = 1;

  const MOUNT = { ground: L('Ground uplight', 'إضاءة أرضية للأعلى'),
    bracket: L('Wall bracket', 'كمرة على الحائط'),
    ceiling: L('Ceiling', 'من السقف') };

  /* ---------------- the photograph ---------------- */
  const W = 16, H = 9;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04060a);
  const camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 100);

  // resolve against this script so the module works at / and /ar/
  const A = new URL('.', import.meta.url).href;
  const T = (f) => A + 'img/' + f;
  const photoTex = new THREE.TextureLoader().load(T('facade-studio.jpg'));
  photoTex.colorSpace = THREE.SRGBColorSpace;
  const maskTex = new THREE.TextureLoader().load(T('facade-studio-mask.png'));
  maskTex.colorSpace = THREE.NoColorSpace;
  const photo = buildPhoto(photoTex, new THREE.Vector2(W, H), maskTex);
  scene.add(photo.mesh);

  const hardware = new THREE.Group();
  hardware.position.z = 0.02;
  scene.add(hardware);

  // the building stands on the piers between the openings, the brackets and ceiling runs sit on
  // the window centres: both sets were read off this photograph's own facade
  const PIERS = [0.109, 0.241, 0.497, 0.600];
  const WINDOW_CENTRES = [0.047, 0.183, 0.313, 0.436, 0.560, 0.684, 0.807, 0.930];

  const toWorld = (uv) => new THREE.Vector2((uv.x - 0.5) * W, (uv.y - 0.5) * H);

  function radial(stops) {
    const s = document.createElement('canvas'); s.width = s.height = 128;
    const g = s.getContext('2d');
    const rg = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    stops.forEach(([p, c]) => rg.addColorStop(p, c));
    g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(s);
  }
  const SHADOW = radial([[0, 'rgba(0,0,0,0.72)'], [0.55, 'rgba(0,0,0,0.28)'], [1, 'rgba(0,0,0,0)']]);
  const GLOW = radial([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,235,200,0.55)'], [1, 'rgba(255,220,170,0)']]);

  const texCache = {};
  function cutTexture(src) {
    if (!texCache[src]) {
      const t = new THREE.TextureLoader().load(src);
      t.colorSpace = THREE.SRGBColorSpace;
      texCache[src] = t;
    }
    return texCache[src];
  }

  function resize() {
    const rect = stageEl.getBoundingClientRect();
    const w = Math.max(280, Math.round(rect.width));
    const h = Math.max(120, Math.round(rect.height));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const tanY = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(0, 0, (H / 2) / tanY + 0.4);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stageEl);
  resize();

  const clock = new THREE.Clock();
  let running = true;
  function tick() {
    if (!running) return;
    // a slow breath on the light so the elevation feels alive, not static
    const breath = 0.985 + Math.sin(clock.getElapsedTime() * 0.6) * 0.015;
    photo.uniforms.uReveal.value = reveal * breath;
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  tick();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { running = false; }
    else if (!running) { running = true; tick(); }
  });

  /* ---------------- the elevation ---------------- */
  function unitsFromItems() {
    const out = [];
    items.forEach((it) => {
      const m = model(it.key || it.code);
      if (!m) return;
      for (let i = 0; i < it.qty; i++) out.push({ it, m });
    });
    return out;
  }

  function rebuildScene() {
    hardware.children.slice().forEach((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
      hardware.remove(o);
    });

    const kind = (mountSel && mountSel.value) || 'ground';
    const h = heightEl ? parseFloat(heightEl.value) : 0.1;
    const tilt = THREE.MathUtils.degToRad(tiltEl ? parseFloat(tiltEl.value) : 6);
    const units = unitsFromItems();
    const spots = PIERS;
    const light = [];

    units.slice(0, MAX_FIXTURES).forEach((u, i) => {
      const n = Math.min(units.length, MAX_FIXTURES);
      let x = spots[Math.round(i * (spots.length - 1) / Math.max(n - 1, 1))];
      if (n > spots.length) x += (i % 2 ? 0.006 : -0.006) * Math.floor(i / spots.length);

      let uv, aim;
      if (kind === 'ceiling') { uv = new THREE.Vector2(x, 0.928); aim = new THREE.Vector2(Math.sin(tilt), -1); }
      else if (kind === 'bracket') { uv = new THREE.Vector2(x, 0.26 + h * 0.34); aim = new THREE.Vector2(Math.sin(tilt), 1); }
      else { uv = new THREE.Vector2(x, 0.028); aim = new THREE.Vector2(Math.sin(tilt), 1); }
      aim.normalize();

      const half = THREE.MathUtils.degToRad(Math.max(4, Math.min(140, u.m.angle))) / 2;
      const colour = new THREE.Color((PALETTE[u.it.colour] || PALETTE.warm).hex);
      light.push({ uv, aim, colour, cos: new THREE.Vector2(Math.cos(half * 0.55), Math.cos(half * 1.25)) });

      // the fitting itself, in the photograph's own light: dark anodised body, warm lens, and the
      // lens is the brightest thing on it
      const p = toWorld(uv);
      const cut = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ map: cutTexture(u.m.img), transparent: true, depthWrite: false, color: 0x3a322a }));
      const img = cut.material.map.image;
      const ar = img && img.width ? img.height / img.width : 0.45;
      const hw = 0.62, hh = Math.max(0.10, hw * ar);
      cut.scale.set(hw, hh, 1);
      cut.position.set(p.x, p.y + hh * 0.5, 0);
      hardware.add(cut);

      const line = new THREE.Mesh(new THREE.PlaneGeometry(hw * 0.62, Math.max(0.016, hh * 0.13)),
        new THREE.MeshBasicMaterial({ color: 0xffe4bd, transparent: true, opacity: 0.85, depthWrite: false }));
      line.position.set(p.x, p.y + hh * 0.30, 0.010);
      hardware.add(line);

      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.026, 16), new THREE.MeshBasicMaterial({ color: 0xfff3df }));
      lens.position.set(p.x, p.y + hh * 0.34, 0.012);
      hardware.add(lens);

      const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34),
        new THREE.MeshBasicMaterial({ map: GLOW, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.20, color: colour }));
      glow.position.set(p.x, p.y + hh * 0.34, 0.014);
      hardware.add(glow);

      const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.38),
        new THREE.MeshBasicMaterial({ map: SHADOW, transparent: true, depthWrite: false, opacity: 0.7 }));
      sh.position.set(p.x, p.y + 0.02, 0.004);
      hardware.add(sh);
    });

    photo.setFixtures(light);
    if (emptyEl) emptyEl.style.display = units.length ? 'none' : 'grid';
    renderConfig(kind, tilt, units);
  }

  function renderConfig(kind, tilt, units) {
    if (!configOut) return;
    const tiltDeg = Math.round(THREE.MathUtils.radToDeg(tilt));
    const parts = [MOUNT[kind] || kind];
    if (units.length) parts.push(L('tilt ', 'الميل ') + '<span dir="ltr">' + tiltDeg + '°</span>');
    if (units.length > MAX_FIXTURES) {
      parts.push(L('first ' + MAX_FIXTURES + ' units shown', 'تظهر أول ' + MAX_FIXTURES + ' وحدة'));
    }
    configOut.innerHTML = parts.join(' · ');
  }

  /* ---------------- range data from the picker ---------------- */
  function model(key) {
    const btn = picker.querySelector('[data-key="' + key + '"]') || picker.querySelector('[data-code="' + key + '"]');
    if (!btn) return null;
    return {
      key: btn.getAttribute('data-key') || btn.getAttribute('data-code'),
      code: btn.getAttribute('data-code'),
      family: btn.getAttribute('data-family'),
      power: parseFloat(btn.getAttribute('data-power')) || 1,
      angle: parseFloat(btn.getAttribute('data-angle')) || 45,
      img: btn.getAttribute('data-img'),
      pn: btn.getAttribute('data-pn'),
      spec: btn.getAttribute('data-spec')
    };
  }

  /* ---------------- scenes: a real model, its own beam, and where it is fixed ---------------- */
  const SCENES = {
    lobby: { mount: 'ground', height: 0.10, tilt: 6, key: 'GY2.1-linear', colour: 'warm', qty: 4 },
    retail: { mount: 'bracket', height: 0.55, tilt: 12, key: 'XG2.0', colour: 'cool', qty: 4 },
    crown: { mount: 'ceiling', height: 0.10, tilt: 14, key: 'XH1.0', colour: 'amber', qty: 4 }
  };

  function playTo(name) {
    const s = SCENES[name];
    if (!s || !model(s.key)) return;
    if (mountSel) mountSel.value = s.mount;
    if (heightEl) heightEl.value = s.height;
    if (tiltEl) tiltEl.value = s.tilt;
    activeColour = s.colour;
    swatches.forEach((sw) => sw.setAttribute('aria-pressed', sw.getAttribute('data-colour') === s.colour ? 'true' : 'false'));
    items = [{ key: s.key, qty: s.qty, colour: s.colour }];
    selected = items[0];
    sceneBtns.forEach((b) => b.classList.toggle('on', b.getAttribute('data-scene') === name));
    // the light arrives rather than snapping on
    reveal = 0.06;
    renderAll();
    const t0 = performance.now();
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / 900);
      reveal = 0.06 + 0.94 * (k * k * (3 - 2 * k));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------------- basket + spec list ---------------- */
  function specText() {
    const lines = [L('QNile — project selection', 'QNile — اختيار مشروع'), new Date().toISOString().slice(0, 10), ''];
    if (!items.length) lines.push(L('(no fixtures selected)', '(لم تُختَر وحدات)'));
    items.forEach((it) => {
      const m = model(it.key || it.code);
      const col = PALETTE[it.colour] || PALETTE.warm;
      lines.push(m.code + '  ×' + it.qty + '   ' + m.pn + '   ' + famLabel(m.family) + '   ' + m.spec + '   ' + L('light: ', 'اللون: ') + colLabel(it.colour));
    });
    const total = items.reduce((s, i) => s + i.qty, 0);
    lines.push('', L('Total fixtures: ', 'إجمالي الوحدات: ') + total,
      L('Visual simulation only, not a photometric calculation. Specifications from the QNile product catalogue.',
        'محاكاة بصرية فقط، وليست قياسات ضوئية. المواصفات من كتالوج منتجات QNile.'));
    return lines.join('\n');
  }

  function renderBasket() {
    basket.innerHTML = '';
    if (!items.length) {
      basket.innerHTML = '<div style="padding:18px 14px;font-family:var(--mono);font-size:.62rem;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)">' + L('Nothing on the elevation yet', 'لا شيء على الواجهة بعد') + '</div>';
    }
    items.forEach((it) => {
      const m = model(it.key || it.code);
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
    const arCount = (n, one, two, few, many) =>
      (n === 1 ? one : n === 2 ? two : (n >= 3 && n <= 10 ? n + ' ' + few : n + ' ' + many));
    counters.forEach((c) => {
      c.textContent = IS_AR
        ? arCount(items.length, 'موديل واحد', 'موديلان', 'موديلات', 'موديل') + ' · ' +
          arCount(total, 'وحدة واحدة', 'وحدتان', 'وحدات', 'وحدة')
        : (items.length + ' model' + (items.length === 1 ? '' : 's') + ' · ' + total + ' fixture' + (total === 1 ? '' : 's'));
    });
    specOut.textContent = specText();
    if (colourHint) {
      colourHint.textContent = items.length
        ? L('Sets the beam colour', 'يحدد لون الشعاع')
        : L('Tap a fixture first', 'اختر وحدة من اللوحة أولًا');
    }
  }

  function encodeState(list) {
    if (!list.length) return '';
    const s = list.map((i) => (i.key || i.code) + ':' + i.qty + ':' + i.colour).join(',');
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decodeState(h) {
    try {
      const s = atob(h.replace(/-/g, '+').replace(/_/g, '/'));
      return s.split(',').map((part) => {
        const p = part.split(':');
        return { key: p[0], qty: Math.max(1, parseInt(p[1], 10) || 1), colour: p[2] || 'warm' };
      }).filter((i) => !!model(i.key));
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
      const key = btn.getAttribute('data-key') || btn.getAttribute('data-code');
      const code = btn.getAttribute('data-code');
      const found = items.filter((i) => (i.key || i.code) === key)[0];
      if (found) { found.qty += 1; selected = found; }
      else {
        const entry = { key, qty: 1, colour: activeColour };
        items.push(entry); selected = entry;
      }
      sceneBtns.forEach((b) => b.classList.remove('on'));
      reveal = 1;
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

  sceneBtns.forEach((b) => b.addEventListener('click', () => playTo(b.getAttribute('data-scene'))));
  [mountSel, heightEl, tiltEl].forEach((el) => {
    if (!el) return;
    el.addEventListener('input', () => {
      sceneBtns.forEach((b) => b.classList.remove('on'));
      rebuildScene();
    });
  });

  copyBtn && copyBtn.addEventListener('click', () => {
    const text = specText();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast(L('Spec list copied', 'تم نسخ القائمة')), () => toast(L('Copy failed', 'تعذّر النسخ')));
    } else {
      const tmp = document.createElement('textarea');
      tmp.value = text; document.body.appendChild(tmp); tmp.select();
      document.execCommand('copy'); tmp.remove();
      toast(L('Spec list copied', 'تم نسخ القائمة'));
    }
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

  clearBtn && clearBtn.addEventListener('click', () => {
    items = []; selected = null;
    sceneBtns.forEach((b) => b.classList.remove('on'));
    renderAll();
    toast(L('Elevation cleared', 'تم مسح الواجهة'));
  });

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
      if (Array.isArray(saved)) items = saved.filter((i) => !!model(i.key || i.code));
    } catch (e) {}
  }
  reveal = 1;
  renderAll();
}
