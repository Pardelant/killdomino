// Partículas de la vista 3D: puntos cuadrados (como píxeles grandes, a juego con el
// pixel-art) en un solo `THREE.Points` por sistema, con un búfer circular.
//
// Dos sistemas: `glow` (mezcla aditiva: chispas, brasas, destellos) y `dust` (mezcla
// normal con transparencia: polvo, humo, astillas).

import * as THREE from 'three';

const VERTEX = /* glsl */ `
  attribute float size;
  attribute vec4 tint;
  uniform float uScale;
  varying vec4 vTint;
  void main() {
    vTint = size > 0.0 ? tint : vec4(0.0);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * uScale / -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAGMENT = /* glsl */ `
  varying vec4 vTint;
  void main() {
    if (vTint.a <= 0.01) discard;
    gl_FragColor = vTint;
    #include <colorspace_fragment>
  }
`;

const tmpA = new THREE.Color();
const tmpB = new THREE.Color();

export function createParticles(scene, { max = 2048, additive = true } = {}) {
  const position = new Float32Array(max * 3);
  const tint = new Float32Array(max * 4);
  const size = new Float32Array(max);
  // Estado por partícula (en CPU).
  const velocity = new Float32Array(max * 3);
  const colorFrom = new Float32Array(max * 3);
  const colorTo = new Float32Array(max * 3);
  const life = new Float32Array(max);
  const maxLife = new Float32Array(max);
  const baseSize = new Float32Array(max);
  const gravity = new Float32Array(max);
  const drag = new Float32Array(max);
  let next = 0;
  let alive = 0;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('tint', new THREE.BufferAttribute(tint, 4).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('size', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: { uScale: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = additive ? 3 : 2;
  scene.add(points);

  // Una ráfaga de `count` partículas en (x, y, z).
  // speed: [mín, máx] px/s · spread: 0 (solo hacia `dir`) .. 1 (en todas direcciones)
  // dir: dirección preferida · up: empuje extra hacia la cámara (+z)
  function emit({
    x, y, z = 10, count = 10, speed = [60, 160], spread = 1, dir = [0, 0, 1], up = 0,
    colors = [0xffffff], fadeTo = null, sizes = [5, 9], lifeMs = [400, 900], gravityZ = 0,
    dragPerSecond = 0.4, jitter = 0,
  }) {
    const d = new THREE.Vector3(...dir).normalize();
    const random = new THREE.Vector3();
    for (let n = 0; n < count; n++) {
      const i = next;
      next = (next + 1) % max;
      random.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize();
      const v = d.clone().lerp(random, spread).normalize();
      const s = speed[0] + Math.random() * (speed[1] - speed[0]);
      position[i * 3] = x + (Math.random() * 2 - 1) * jitter;
      position[i * 3 + 1] = y + (Math.random() * 2 - 1) * jitter;
      position[i * 3 + 2] = z;
      velocity[i * 3] = v.x * s;
      velocity[i * 3 + 1] = v.y * s;
      velocity[i * 3 + 2] = v.z * s + up;
      tmpA.set(colors[Math.floor(Math.random() * colors.length)]);
      tmpB.set(fadeTo ?? tmpA);
      colorFrom.set([tmpA.r, tmpA.g, tmpA.b], i * 3);
      colorTo.set([tmpB.r, tmpB.g, tmpB.b], i * 3);
      maxLife[i] = (lifeMs[0] + Math.random() * (lifeMs[1] - lifeMs[0])) / 1000;
      life[i] = 0;
      baseSize[i] = sizes[0] + Math.random() * (sizes[1] - sizes[0]);
      gravity[i] = gravityZ;
      drag[i] = dragPerSecond;
    }
    alive = max;
  }

  // dt en segundos.
  function update(dt) {
    if (!alive) return;
    let any = 0;
    for (let i = 0; i < max; i++) {
      if (maxLife[i] <= 0) continue;
      life[i] += dt;
      const t = life[i] / maxLife[i];
      if (t >= 1) {
        maxLife[i] = 0;
        size[i] = 0;
        tint[i * 4 + 3] = 0;
        continue;
      }
      any++;
      const damp = Math.pow(Math.max(1 - drag[i], 0.0001), dt);
      velocity[i * 3] *= damp;
      velocity[i * 3 + 1] *= damp;
      velocity[i * 3 + 2] = velocity[i * 3 + 2] * damp + gravity[i] * dt;
      position[i * 3] += velocity[i * 3] * dt;
      position[i * 3 + 1] += velocity[i * 3 + 1] * dt;
      position[i * 3 + 2] = Math.max(1, position[i * 3 + 2] + velocity[i * 3 + 2] * dt);
      for (let c = 0; c < 3; c++) {
        tint[i * 4 + c] = colorFrom[i * 3 + c] + (colorTo[i * 3 + c] - colorFrom[i * 3 + c]) * t;
      }
      // Aditivo: se apaga oscureciendo; normal: se desvanece con alfa.
      tint[i * 4 + 3] = additive ? 1 : 1 - t;
      if (additive) for (let c = 0; c < 3; c++) tint[i * 4 + c] *= 1 - t * t;
      size[i] = baseSize[i] * (1 - 0.5 * t);
    }
    alive = any;
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.tint.needsUpdate = true;
    geometry.attributes.size.needsUpdate = true;
  }

  // Píxeles de pantalla por unidad del mundo a distancia 1 (para el tamaño de los puntos).
  function setScale(value) {
    material.uniforms.uScale.value = value;
  }

  function clear() {
    maxLife.fill(0);
    size.fill(0);
    tint.fill(0);
    alive = 0;
    geometry.attributes.size.needsUpdate = true;
    geometry.attributes.tint.needsUpdate = true;
  }

  return { emit, update, setScale, clear, count: () => alive };
}
