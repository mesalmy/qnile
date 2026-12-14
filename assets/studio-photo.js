/* QNile Project Studio — the photographed elevation.
   The building is a real photograph of a lit facade. The light is computed per fixture and
   written into the photograph's own pixels: the glass keeps its texture, its reflections and
   the room behind it, and the stone keeps its grain. Nothing is painted over the image.
   Visual simulation only, not a photometric calculation. */
import * as THREE from 'three';

export const MAX_FIXTURES = 12;

const VERT = `
  varying vec2 vUv;
  void main(){
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const FRAG = `
  uniform sampler2D uPhoto;
  uniform sampler2D uMask;
  uniform vec2 uSize;
  uniform int uCount;
  uniform vec3 uPos[12];     // fixture position in photo uv
  uniform vec3 uCol[8];     // colour x intensity
  uniform vec2 uAim[12];     // unit direction in photo uv, y up
  uniform vec2 uCos[12];     // x inner edge, y outer edge
  uniform float uGlassBias;
  uniform float uReveal;
  varying vec2 vUv;

  void main(){
    vec3 base = texture2D(uPhoto, vUv).rgb;
    // the openings, fitted to the real mullions of this elevation: light enters the glazing
    // here and stops at the frame, while the stone between the openings keeps its wash
    float glass = texture2D(uMask, vUv).r * uGlassBias;
    float stone = 1.0 - glass;

    float aspect = uSize.x / max(uSize.y, 1.0);
    vec3 light = vec3(0.0);

    for (int i = 0; i < 12; i++) {
      if (i >= uCount) break;
      vec2 v = (vUv - uPos[i].xy) * vec2(aspect, 1.0);
      float d = length(v);
      vec2 dir = normalize(v + vec2(0.00001));
      float c = dot(dir, normalize(uAim[i] + vec2(0.00001)));
      float beam = smoothstep(uCos[i].y, uCos[i].x, c);
      float fall = 1.0 / (1.0 + 7.0 * d * d);
      light += uCol[i] * beam * fall;
    }

    // in place: the light lifts the photograph's own pixels, most inside the glazing where the
    // room behind the glass takes it, and lightly on the stone where the beam grazes it
    light *= uReveal;
    vec3 lit = base * (1.0 + light * (glass * 1.15 + stone * 0.14));
    // and a little of the light's own colour sits in the darkest parts so the beam reads as light
    // roll the highlights off instead of clipping to white
    lit = lit / (1.0 + max(lit - 0.85, 0.0) * 1.6);
    gl_FragColor = vec4(lit, 1.0);
  }`;

export function buildPhoto(tex, size, mask) {
  const uniforms = {
    uPhoto: { value: tex },
    uMask: { value: mask },
    uSize: { value: new THREE.Vector2(size.x, size.y) },
    uCount: { value: 0 },
    uPos: { value: Array.from({ length: 12 }, () => new THREE.Vector3()) },
    uCol: { value: Array.from({ length: 12 }, () => new THREE.Color(0, 0, 0)) },
    uAim: { value: Array.from({ length: 12 }, () => new THREE.Vector2(0, 1)) },
    uCos: { value: Array.from({ length: 12 }, () => new THREE.Vector2(0.9, 0.6)) },
    uGlassBias: { value: 1.0 },
    uReveal: { value: 1.0 }
  };
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(size.x, size.y),
    new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG })
  );
  return {
    mesh, uniforms,
    setFixtures(list) {
      uniforms.uCount.value = Math.min(list.length, MAX_FIXTURES);
      list.slice(0, MAX_FIXTURES).forEach((fx, i) => {
        uniforms.uPos.value[i].set(fx.uv.x, fx.uv.y, 0);
        uniforms.uCol.value[i].copy(fx.colour);
        uniforms.uAim.value[i].copy(fx.aim);
        uniforms.uCos.value[i].copy(fx.cos);
      });
    }
  };
}
