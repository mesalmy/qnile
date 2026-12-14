/* QNile — scroll-driven 3D world for the home page.
   One continuous space: the camera walks down a lit colonnade as the page scrolls,
   sections appear inside it, and the light leans toward the cursor. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';

const host = document.querySelector('[data-world]');
if (host) init(host);

function init(host) {
  const canvas = host.querySelector('.world-canvas');
  const steps = Array.from(host.querySelectorAll('.world-step'));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (e) { return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04060a);
  scene.fog = new THREE.FogExp2(0x04060a, 0.026);

  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 120);
  camera.position.set(0, 1.7, 16);

  /* ---------- the space: a colonnade with a lit wall at the end ---------- */
  const photoTex = new THREE.TextureLoader().load('assets/img/studio-facade.jpg');
  photoTex.colorSpace = THREE.SRGBColorSpace;
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x2a313b, roughness: 0.92, metalness: 0.04 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x11161d, roughness: 0.95, metalness: 0.05 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 90), new THREE.MeshStandardMaterial({
    color: 0x0f141b, roughness: 0.28, metalness: 0.5
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -18;
  scene.add(floor);

  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(40, 22.6),
    new THREE.MeshBasicMaterial({ map: photoTex, color: 0xbfc7d2 }));
  backWall.position.set(0, 7.4, -44);
  scene.add(backWall);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(40, 90), darkMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 9.4, -18);
  scene.add(ceiling);

  // two rows of columns receding down the space
  const columnGeo = new THREE.BoxGeometry(0.9, 9.4, 0.9);
  for (let i = 0; i < 7; i++) {
    const z = 6 - i * 7;
    [-5.2, 5.2].forEach((x) => {
      const col = new THREE.Mesh(columnGeo, stoneMat);
      col.position.set(x, 4.7, z);
      scene.add(col);
    });
  }

  /* ---------- light: ceiling fixtures that switch on as you walk ---------- */
  const beams = [];
  const beamVertex = `
    varying vec2 vUv; varying vec3 vN; varying vec3 vV;
    void main(){
      vUv = uv;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vV = -mv.xyz; vN = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * mv;
    }`;
  const beamFragment = `
    uniform vec3 uColor; uniform float uOpacity; uniform float uLit;
    varying vec2 vUv; varying vec3 vN; varying vec3 vV;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      float along = 1.0 - clamp(vUv.y, 0.0, 1.0);
      float axial = pow(1.0 - along, 1.5) * smoothstep(0.0, 0.06, along) * (1.0 - smoothstep(0.75, 1.0, along));
      float facing = abs(dot(normalize(vN), normalize(vV)));
      float edge = smoothstep(0.02, 0.6, facing);
      float grain = mix(0.6, 1.1, hash(gl_FragCoord.xy * 0.6));
      gl_FragColor = vec4(uColor, axial * edge * grain * uOpacity * uLit);
    }`;

  const COLOURS = [0xffd9a0, 0xfff2dc, 0x8ef0e2, 0xffd9a0, 0xfff2dc, 0x8ef0e2];
  for (let i = 0; i < 6; i++) {
    const z = 4 - i * 7;
    const x = i % 2 ? 3.1 : -3.1;
    const colour = new THREE.Color(COLOURS[i]);

    // the fixture: a small housing at the ceiling with a lens
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.34, 18),
      new THREE.MeshStandardMaterial({ color: 0x1a1f27, roughness: 0.5, metalness: 0.8 }));
    body.position.set(x, 9.05, z);
    scene.add(body);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.11, 18), new THREE.MeshBasicMaterial({ color: colour }));
    lens.rotation.x = Math.PI / 2;
    lens.position.set(x, 8.86, z);
    scene.add(lens);

    // the cone from the lens down to the floor
    const from = new THREE.Vector3(x, 8.86, z);
    const to = new THREE.Vector3(x * 1.25, 0, z - 1.6);
    const dir = to.clone().sub(from);
    const len = dir.length();
    const rad = Math.tan(0.20) * len;
    const geo = new THREE.ConeGeometry(rad, len, 30, 1, true);
    geo.translate(0, -len / 2, 0);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: colour }, uOpacity: { value: 0.10 }, uLit: { value: 0 } },
      vertexShader: beamVertex, fragmentShader: beamFragment,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
    });
    const cone = new THREE.Mesh(geo, mat);
    cone.position.copy(from);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize());
    cone.renderOrder = 2;
    scene.add(cone);

    const spot = new THREE.SpotLight(colour, 0, 26, 0.42, 1, 1.4);
    spot.position.copy(from);
    spot.target.position.copy(to);
    scene.add(spot); scene.add(spot.target);

    beams.push({ cone, mat, spot, base: 26, lens, z });
  }

  scene.add(new THREE.AmbientLight(0x35435a, 0.34));
  const rim = new THREE.DirectionalLight(0x35506e, 0.5);
  rim.position.set(-8, 12, 10);
  scene.add(rim);

  /* ---------- scroll and pointer ---------- */
  let target = 0, current = 0, pointer = { x: 0, y: 0 }, pTarget = { x: 0, y: 0 };
  const camFrom = new THREE.Vector3(0, 1.75, 16);
  const camTo = new THREE.Vector3(0.6, 2.4, -26);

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
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.95 ? 66 : 52;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', (e) => {
    pTarget.x = (e.clientX / window.innerWidth - 0.5) * 2;
    pTarget.y = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  let raf = 0;
  function frame() {
    raf = requestAnimationFrame(frame);
    target = progress();
    current += (target - current) * 0.09;
    pointer.x += (pTarget.x - pointer.x) * 0.05;
    pointer.y += (pTarget.y - pointer.y) * 0.05;

    const p = reduce ? 0.35 : current;
    camera.position.lerpVectors(camFrom, camTo, p);
    camera.position.x += pointer.x * 0.9;
    camera.position.y += -pointer.y * 0.5;
    camera.lookAt(camera.position.x * 0.2, 2.2 + p * 0.6, camera.position.z - 18);

    beams.forEach((b, i) => {
      const on = Math.min(1, Math.max(0, (p - i * 0.09) * 4));
      b.mat.uniforms.uLit.value = on;
      b.spot.intensity = b.base * on;
      b.lens.material.color.multiplyScalar(1);
    });

    steps.forEach((s, i) => {
      const span = 1 / steps.length;
      const d = Math.abs(p - (i + 0.5) * span) / span;   // 0 centred on this step, 1 at a neighbour
      const o = Math.max(0, Math.min(1, 1 - (d - 0.25) * 3.2));  // one step on screen at a time
      s.style.opacity = String(o);
      s.style.transform = `translateY(${(1 - o) * 16}px)`;
    });

    renderer.render(scene, camera);
  }

  resize();
  frame();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); }
    else { cancelAnimationFrame(raf); frame(); }
  });
}
