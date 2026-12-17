// Fichas 3D generadas por código: una caja con bordes redondeados (el canto de hueso) y
// el sprite actual en la cara de arriba.
//
// No guardan estado del juego. Cada fotograma se sincronizan con las fichas de la vista
// DOM (#manoJugada y #contenedor), que siguen existiendo aunque invisibles:
// - el DOM dice DÓNDE debe acabar cada ficha (el centro de su <img>) y CÓMO es (sprite y
//   clases: x2, flipped, quemada, rechazada);
// - la vista 3D decide cómo llega: cada ficha tiene una pose propia (posición, giro,
//   escala) que persigue a la del DOM, y las animaciones de este archivo la toman un
//   rato: el vuelo de la mano a la mesa, el reparto boca abajo, el volteo del demonio,
//   las fichas que salen volando con la TNT y la ficha que el jugador arrastra.
// - con la cámara del jugador, la mano no está tumbada donde dice el DOM: está de pie en
//   el borde de la mesa, mirándole, en el mismo orden y con la misma x.
// Los tintes se dan en sRGB (como el CSS del 2D); Three.js trabaja en lineal.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { $ } from '../dom/dom.js';
import { STAGE_HEIGHT, STAGE_WIDTH, stageRect } from '../dom/stage.js';
import { ease, follow, lerp, ms, progress } from './anim.js';
import { pixelTexture } from './scene.js';

// Medidas en px del escenario: las del sprite por la escala que le da el CSS.
const KINDS = {
  hand: { selector: '#contenedor img.dado', width: 33 * 2.6, height: 82 * 2.6, depth: 26, radius: 9 },
  board: { selector: '#manoJugada img.dadoJugado', width: 73 * 2.1, height: 39 * 2.1, depth: 20, radius: 8 },
};

const BONE = 0xe4ebe6;          // canto de la ficha
const BURN_MS = 450;            // lo que tarda en cerrarse la quema (como el CSS)
const HOVER_LIFT = 22;          // la ficha bajo el ratón se levanta…
const HOVER_BOB = 6;            // …y flota (como la animación `flotar` del 2D)
const DRAG_LIFT = 90;           // altura a la que se lleva una ficha agarrada
const FOLLOW_MS = { hand: 45, board: 25 }; // lo que tarda una ficha en seguir a su <img>
const POSE_TTL = 4000;          // ms que se recuerda dónde estaba una ficha que salió de la mano
const ONE = new THREE.Vector3(1, 1, 1);

// Cámara del jugador: la mano de pie en su borde de la mesa, inclinada hacia atrás (como
// un atril) para que vea las caras.
const STAND = { tilt: 1.12, rowY: -545, spread: 0.95 };
const STANDING = new THREE.Euler(STAND.tilt, 0, 0);
const FLAT = new THREE.Euler(0, 0, 0);
const DRAG_TILT = 0.5;          // con esa cámara, la ficha agarrada sobre la mesa se inclina hacia él
const DRAGGED = new THREE.Euler();
// Hasta dónde se puede llevar una ficha (el tapete, menos un margen).
const REACH = { x: (STAGE_WIDTH * 1.12) / 2 - 90, y: (STAGE_HEIGHT * 1.12) / 2 - 70 };
// Fichas de la mesa más allá del borde del tapete: la mesa del DOM guarda hasta 16 y
// deja las viejas fuera de pantalla (y al acabar la mano la desliza fuera entera). En la
// cenital no se ven; con la cámara del jugador se verían flotando tras el canto, así que
// se encogen hasta desaparecer al llegar al borde.
const EDGE = { from: (STAGE_WIDTH * 1.12) / 2 - 80, to: (STAGE_WIDTH * 1.12) / 2 + 20 };
const edgeFactor = (tile) => (tile.kind === 'board'
  ? THREE.MathUtils.clamp((EDGE.to - Math.abs(tile.pos.x)) / (EDGE.to - EDGE.from), 0, 1)
  : 1);
const STAND_HOVER = 2.5;        // de pie, el hover la acerca a la cámara (en vez de subirla)
const toCamera = new THREE.Vector3();
const standZ = (k) => (k.height / 2) * Math.sin(STAND.tilt) + (k.depth / 2) * Math.cos(STAND.tilt);
const GRABBED = new THREE.Vector3(1.06, 1.06, 1.06);

// Una ficha de la mesa (horizontal) que viene de la mano (vertical) empieza girada 90° y
// estirada para que parezca la de la mano y se transforma en el vuelo.
const HAND_AS_BOARD = new THREE.Vector3(
  KINDS.hand.height / KINDS.board.width,
  KINDS.hand.width / KINDS.board.height,
  KINDS.hand.depth / KINDS.board.depth,
);

const bodyMaterial = new THREE.MeshStandardMaterial({ color: BONE, roughness: 0.55, metalness: 0 });
const geometries = {};
const faceGeometries = {};

function geometryFor(kind) {
  const k = KINDS[kind];
  geometries[kind] ||= new RoundedBoxGeometry(k.width, k.height, k.depth, 3, k.radius);
  faceGeometries[kind] ||= new THREE.PlaneGeometry(k.width, k.height);
  return { body: geometries[kind], face: faceGeometries[kind] };
}

// ---- Texturas por sprite ----
// Los .png se cargan una vez. Los .gif (fichas especiales) son animados: no basta con
// copiar su <img> a un canvas (drawImage siempre da el primer fotograma), así que se
// decodifican todos sus fotogramas con ImageDecoder (WebCodecs) y se elige el que toca
// según el tiempo. Si eso falla, se queda el primer fotograma, quieto.

const textures = new Map(); // src -> { texture, canvas?, frames?, total?, frame? }
const MIN_GIF_FRAME_MS = 20; // como los navegadores: un retardo de 0-10 ms vale 100 ms

async function decodeGif(src) {
  if (typeof ImageDecoder === 'undefined') throw new Error('ImageDecoder no disponible');
  const data = await (await fetch(src)).arrayBuffer();
  const decoder = new ImageDecoder({ data, type: 'image/gif' });
  try {
    await decoder.tracks.ready;
    const count = decoder.tracks.selectedTrack.frameCount;
    const frames = [];
    for (let index = 0; index < count; index++) {
      const { image } = await decoder.decode({ frameIndex: index });
      const ms = (image.duration ?? 0) / 1000; // VideoFrame.duration va en microsegundos
      frames.push({ bitmap: await createImageBitmap(image), duration: ms > 10 ? Math.max(ms, MIN_GIF_FRAME_MS) : 100 });
      image.close();
    }
    return frames;
  } finally {
    decoder.close();
  }
}

async function firstFrame(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return [{ bitmap: image, duration: Infinity }];
}

function textureFor(src) {
  let entry = textures.get(src);
  if (entry) return entry.texture;
  if (/\.gif($|\?)/i.test(src)) {
    const canvas = document.createElement('canvas'); // se dimensiona al decodificar
    canvas.width = 1;
    canvas.height = 1;
    entry = { texture: pixelTexture(new THREE.CanvasTexture(canvas)), canvas, frames: null, frame: -1 };
    const ready = entry;
    decodeGif(src)
      .catch((error) => {
        console.warn(`GIF sin animar en 3D (${src}):`, error);
        return firstFrame(src);
      })
      .then((frames) => {
        if (!frames.length) return;
        ready.canvas.width = frames[0].bitmap.width;
        ready.canvas.height = frames[0].bitmap.height;
        ready.texture.dispose(); // WebGL2 reserva la textura con tamaño fijo: se vuelve a crear
        ready.total = frames.reduce((sum, f) => sum + f.duration, 0);
        ready.frames = frames;
        ready.frame = -1;
      })
      .catch((error) => console.warn(`No se pudo cargar ${src} en 3D:`, error));
  } else {
    entry = { texture: pixelTexture(new THREE.TextureLoader().load(src)) };
  }
  textures.set(src, entry);
  return entry.texture;
}

// Fotograma de cada GIF según el reloj. Solo se sube a la GPU cuando cambia.
function refreshAnimatedTextures(now) {
  for (const entry of textures.values()) {
    if (!entry.frames) continue;
    let index = 0;
    if (Number.isFinite(entry.total) && entry.frames.length > 1) {
      let t = now % entry.total;
      while (t >= entry.frames[index].duration) t -= entry.frames[index++].duration;
    }
    if (index === entry.frame) continue;
    entry.frame = index;
    const context = entry.canvas.getContext('2d');
    context.clearRect(0, 0, entry.canvas.width, entry.canvas.height);
    context.drawImage(entry.frames[index].bitmap, 0, 0);
    entry.texture.needsUpdate = true;
  }
}

// ---- Halo: un brillo redondo "pixelado" (16x16 sin suavizado), a juego con los sprites ----

function haloTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(8, 8, 1, 8, 8, 8);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.55, 'rgba(255,255,255,0.55)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 16, 16);
  return pixelTexture(new THREE.CanvasTexture(canvas));
}

let haloMap = null;
let haloGeometry = null; // compartida: los halos solo liberan su material
export function createHalo() {
  haloMap ||= haloTexture();
  haloGeometry ||= new THREE.PlaneGeometry(1, 1);
  const mesh = new THREE.Mesh(
    haloGeometry,
    new THREE.MeshBasicMaterial({ map: haloMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  mesh.renderOrder = 1;
  mesh.visible = false;
  return mesh;
}

// Halo bajo la ficha arrastrada: verde si se puede jugar, rojo si no.
const DROP_COLORS = { play: 0x66ff88, noPlay: 0xff5544 };

// ---- Fichas ----

const pose = () => ({ pos: new THREE.Vector3(), rot: new THREE.Euler(), scale: new THREE.Vector3(1, 1, 1) });

export function createTiles({ scene, camera, stageToTable, screenToTable, screenToRow, toScreen, cameraMode }) {
  const tiles = new Map();   // <img> -> tile
  const recent = new Map();  // uid -> pose de una ficha que acaba de salir de la mano
  const free = [];           // fichas sueltas (TNT, cerveza): ya no siguen a ningún <img>
  let hoveredUid = null;
  let drag = null;           // { tile, x, y, drop }
  let lastNow = 0;
  let animateNew = false;    // la primera sincronización (al activar el 3D) no anima nada
  let listener = () => {};
  const origins = new Map(); // nombre -> { pos, time }: de dónde sale una ficha (el objeto)

  const halo = createHalo();
  scene.add(halo);

  // ---- Crear y quitar ----

  function create(img, kind) {
    const { body, face } = geometryFor(kind);
    const group = new THREE.Group();
    const bodyMesh = new THREE.Mesh(body, bodyMaterial);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    const faceMaterial = new THREE.MeshBasicMaterial({
      map: textureFor(img.src), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide,
    });
    const faceMesh = new THREE.Mesh(face, faceMaterial);
    faceMesh.position.z = KINDS[kind].depth / 2 + 0.5;
    group.add(bodyMesh, faceMesh);
    const tile = {
      img, kind, group, faceMesh, faceMaterial, src: img.src, burnStart: null, burn: 1,
      ...pose(), goalRot: FLAT, edge: 1, lift: 0, anim: null, hold: false, gone: false, pendingSrc: null,
    };
    // Para el raycasting: cada malla sabe a qué ficha pertenece.
    bodyMesh.userData.tile = tile;
    faceMesh.userData.tile = tile;
    scene.add(group);
    tiles.set(img, tile);
    return tile;
  }

  function dispose(tile, now) {
    if (tile.kind === 'hand' && !tile.gone && tile.img.dataset.uid) {
      // Si la ficha se ha jugado, la de la mesa saldrá desde aquí.
      recent.set(tile.img.dataset.uid, {
        pos: tile.group.position.clone(), rot: tile.group.rotation.clone(), time: now,
      });
    }
    if (drag?.tile === tile) drag = null;
    scene.remove(tile.group);
    tile.faceMaterial.dispose();
    tiles.delete(tile.img);
  }

  // ---- Destino que marca el DOM ----

  const standing = (tile) => tile.kind === 'hand' && cameraMode() === 'player';

  // Pose final de la ficha (posición; el giro queda en tile.goalRot).
  function target(tile) {
    const rect = stageRect(tile.img);
    const k = KINDS[tile.kind];
    // El centro del <img> en la vista cenital es donde debe verse la cara de la ficha.
    const point = stageToTable(rect.left + rect.width / 2, rect.top + rect.height / 2, k.depth);
    if (standing(tile)) {
      tile.goalRot = STANDING;
      return new THREE.Vector3(point.x * STAND.spread, STAND.rowY, standZ(k));
    }
    tile.goalRot = FLAT;
    return new THREE.Vector3(point.x, point.y, k.depth / 2);
  }

  // Punto de la mesa que se ve bajo un elemento DOM (el contador, el objeto); null si
  // está oculto (rect vacío).
  function stagePoint(element, height = 0) {
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    if (!rect.width && !rect.height) return null;
    const stage = stageRect(element);
    return screenToTable(stage.left + stage.width / 2, stage.top + stage.height / 2, height).clone();
  }

  // Los efectos apuntan de dónde sale una ficha que aún no existe (la blanca sale del
  // objeto, que se oculta justo antes de que aparezca su ficha).
  function setOrigin(name, pos) {
    origins.set(name, { pos: pos.clone(), time: lastNow });
  }

  function takeOrigin(name, now) {
    const origin = origins.get(name);
    origins.delete(name);
    return origin && now - origin.time < POSE_TTL ? origin.pos : null;
  }

  // ---- Animaciones ----
  // Un vuelo va de una pose de salida a la del DOM, que puede moverse mientras tanto (la
  // mesa se desliza): cada fotograma se interpola hacia donde esté el destino entonces.

  function fly(tile, now, from, { duration, arc = 0, easing = ease.inOutCubic, land = 0 }) {
    tile.anim = {
      start: now, duration: ms(duration), arc, easing, land,
      from: { pos: from.pos.clone(), rot: from.rot.clone(), scale: from.scale.clone() },
    };
  }

  function stepAnim(tile, now, goal) {
    const a = tile.anim;
    const t = progress(now, a.start, a.duration);
    const e = a.easing(t);
    tile.pos.lerpVectors(a.from.pos, goal, e);
    tile.pos.z += Math.sin(Math.PI * t) * a.arc;
    const g = tile.goalRot;
    tile.rot.set(lerp(a.from.rot.x, g.x, e), lerp(a.from.rot.y, g.y, e), lerp(a.from.rot.z, g.z, e));
    tile.scale.lerpVectors(a.from.scale, ONE, e);
    // Sprite nuevo (demonio, imán): se cambia cuando la ficha está boca abajo.
    if (tile.pendingSrc && t >= 0.5) applySrc(tile, tile.pendingSrc);
    if (t >= 1) {
      tile.anim = null;
      if (a.land) listener('land', { tile, strength: a.land });
    }
  }

  // Cómo llega cada ficha nueva.
  function arrive(tile, now, goal) {
    const from = pose();
    if (tile.kind === 'hand') {
      // Reparto y robo: sale boca abajo del contador de fichas y se da la vuelta.
      from.pos.copy(stagePoint($('contadorFichas')) ?? goal.clone().add(new THREE.Vector3(500, -200, 0)));
      from.pos.z = 60;
      from.rot.set(0, Math.PI, (Math.random() - 0.5) * 0.8);
      from.scale.setScalar(0.7);
      fly(tile, now, from, { duration: 380, arc: 110, land: 0.12 });
      return;
    }
    const origin = tile.img.dataset.origin || 'player';
    const flipped = tile.img.classList.contains('flipped');
    const uid = tile.img.dataset.uid ?? '';
    const played = recent.get(uid);
    if (origin === 'player' && played && now - played.time < POSE_TTL) {
      // De la mano (o de donde la soltó el jugador) a la mesa, girando a horizontal.
      recent.delete(uid);
      from.pos.copy(played.pos);
      from.rot.set(played.rot.x, played.rot.y, (flipped ? 1 : -1) * Math.PI / 2 + played.rot.z);
      from.scale.copy(HAND_AS_BOARD);
      fly(tile, now, from, { duration: 430, arc: Math.max(40, 160 - played.pos.z), land: 0.35 });
    } else if (origin === 'rat') {
      // La rata juega desde su lado de la mesa (arriba).
      from.pos.set(goal.x + (Math.random() - 0.5) * 200, goal.y + 650, 220);
      from.rot.set(0, 0, (Math.random() < 0.5 ? -1 : 1) * Math.PI);
      fly(tile, now, from, { duration: 470, arc: 90, land: 0.3 });
    } else if (origin === 'start') {
      // Ficha inicial: cae girando desde arriba.
      from.pos.set(goal.x, goal.y, 650);
      from.rot.set(0.4, -0.3, Math.PI * 2);
      from.scale.setScalar(1.15);
      fly(tile, now, from, { duration: 650, easing: ease.outCubic, land: 0.6 });
    } else if (origin === 'blank') {
      // La ficha blanca sale del objeto equipado.
      from.pos.copy(takeOrigin('blank', now) ?? stagePoint($('objectContainer')) ?? new THREE.Vector3(goal.x, goal.y - 400, 0));
      from.pos.z = 80;
      from.rot.set(0, 0, Math.PI);
      from.scale.setScalar(0.5);
      fly(tile, now, from, { duration: 500, arc: 160, land: 0.35 });
    } else {
      // Cerveza y demás: cae del cielo.
      from.pos.set(goal.x, goal.y + 120, 420);
      from.rot.set(0, 0, Math.PI / 2);
      fly(tile, now, from, { duration: 500, easing: ease.outCubic, land: 0.35 });
    }
  }

  // ---- Aspecto ----

  function applySrc(tile, src) {
    tile.pendingSrc = null;
    tile.faceMaterial.map = textureFor(src);
    tile.faceMaterial.needsUpdate = true;
  }

  function updateLook(tile, now) {
    const { img, faceMesh, faceMaterial } = tile;
    if (img.src !== tile.src) {
      tile.src = img.src;
      if (animateNew && tile.kind === 'hand' && !tile.anim && drag?.tile !== tile && !tile.hold) {
        // Cambio de ficha (demonio, imán): media vuelta, cambia el sprite y otra media.
        tile.pendingSrc = img.src;
        fly(tile, now, { pos: tile.pos, rot: new THREE.Euler(tile.goalRot.x, Math.PI * 2, 0), scale: tile.scale },
          { duration: 420, arc: 60 });
      } else {
        applySrc(tile, img.src);
      }
    }
    faceMesh.scale.x = img.classList.contains('flipped') ? -1 : 1;

    const color = faceMaterial.color;
    color.setRGB(1, 1, 1);
    if (img.classList.contains('x2') || img.classList.contains('x2h')) {
      // Arcoíris (la animación `rainbow` del 2D): un tinte pastel que gira.
      color.setHSL((now / 500) % 1, 0.9, 0.8, THREE.SRGBColorSpace);
    }
    if (img.style.filter.includes('sepia')) color.setRGB(1, 0.35, 0.3, THREE.SRGBColorSpace); // rechazada

    // Quemada: se oscurece y luego se encoge hasta desaparecer.
    tile.burn = 1;
    if (img.classList.contains('burn-effect')) color.setRGB(0.35, 0.22, 0.15, THREE.SRGBColorSpace);
    if (img.classList.contains('burn-effect-active')) {
      tile.burnStart ??= now;
      tile.burn = Math.max(0, 1 - (now - tile.burnStart) / ms(BURN_MS));
    }
  }

  // ---- Pose de cada fotograma ----

  function updatePose(tile, now, dt) {
    const k = KINDS[tile.kind];
    const goal = target(tile);
    const step = dt * 1000;

    if (drag?.tile === tile) {
      // Agarrada: sigue al ratón y se inclina con el movimiento. Sobre la mesa va por
      // encima del tapete, bajo el puntero; con la cámara del jugador, sobre la mano se
      // desliza de pie por su fila (para cambiarla de sitio).
      const inRow = standing(tile) && drag.drop === null;
      const height = inRow ? standZ(k) : k.depth + DRAG_LIFT;
      // En la fila, la x bajo el puntero a la profundidad de la fila (plano vertical).
      const point = inRow ? screenToRow(drag.x, drag.y, STAND.rowY - 40) : screenToTable(drag.x, drag.y, height);
      const goalX = THREE.MathUtils.clamp(point.x, -REACH.x, REACH.x);
      const goalY = inRow ? STAND.rowY - 40 : THREE.MathUtils.clamp(point.y, -REACH.y, REACH.y);
      const goalZ = inRow ? standZ(k) + 30 : k.depth / 2 + DRAG_LIFT;
      DRAGGED.set(inRow ? STAND.tilt : (cameraMode() === 'player' ? DRAG_TILT : 0), 0, 0);
      const beforeX = tile.pos.x;
      const beforeY = tile.pos.y;
      const f = follow(step, 35);
      tile.pos.x += (goalX - tile.pos.x) * f;
      tile.pos.y += (goalY - tile.pos.y) * f;
      tile.pos.z += (goalZ - tile.pos.z) * follow(step, 70);
      const vx = dt > 0 ? (tile.pos.x - beforeX) / dt : 0;
      const vy = dt > 0 ? (tile.pos.y - beforeY) / dt : 0;
      const g = follow(step, 90);
      tile.rot.y += (THREE.MathUtils.clamp(vx * 0.0005, -0.5, 0.5) - tile.rot.y) * g;
      tile.rot.x += (DRAGGED.x + THREE.MathUtils.clamp(-vy * 0.0005, -0.5, 0.5) - tile.rot.x) * g;
      tile.rot.z += (0 - tile.rot.z) * g;
      tile.scale.lerp(GRABBED, g);
    } else if (tile.hold) {
      // Soltada sobre la mesa: se queda quieta mientras el modelo decide si se juega.
    } else if (tile.anim) {
      stepAnim(tile, now, goal);
    } else {
      const f = follow(step, FOLLOW_MS[tile.kind]);
      const g = tile.goalRot;
      tile.pos.lerp(goal, f);
      tile.rot.set(lerp(tile.rot.x, g.x, f), lerp(tile.rot.y, g.y, f), lerp(tile.rot.z, g.z, f));
      tile.scale.lerp(ONE, f);
    }

    const hovered = tile.kind === 'hand' && !drag && !tile.anim && !tile.hold && tile.img.dataset.uid === hoveredUid;
    const lift = hovered ? HOVER_LIFT + Math.sin(now / 95) * HOVER_BOB : 0;
    tile.lift += (lift - tile.lift) * follow(step, 40);

    tile.group.position.copy(tile.pos);
    if (standing(tile)) {
      // De pie, subirla la movería en pantalla (y el ratón dejaría de tocarla): se acerca
      // a la cámara, que la agranda sin moverla.
      toCamera.copy(camera.position).sub(tile.pos).normalize();
      tile.group.position.addScaledVector(toCamera, tile.lift * STAND_HOVER);
    } else {
      tile.group.position.z += tile.lift;
    }
    tile.group.rotation.copy(tile.rot);
    tile.edge = edgeFactor(tile);
    tile.group.visible = !tile.gone && tile.edge > 0;
    tile.group.scale.copy(tile.scale).multiplyScalar(Math.max(tile.burn * tile.edge, 0.001));
    // El raycasting puede llegar antes del siguiente render (o con la ventana en segundo
    // plano, sin requestAnimationFrame): las matrices tienen que estar al día ya.
    tile.group.updateMatrixWorld(true);
  }

  function updateHalo(now) {
    const tile = drag?.tile;
    if (!tile || !drag.drop) {
      halo.visible = false;
      return;
    }
    halo.visible = true;
    halo.material.color.set(DROP_COLORS[drag.drop]);
    halo.material.opacity = 0.55 + Math.sin(now / 120) * 0.15;
    const k = KINDS[tile.kind];
    halo.position.set(tile.pos.x, tile.pos.y, 1.5);
    halo.scale.set(k.width * 2.2, k.height * 1.5, 1);
    halo.updateMatrixWorld();
  }

  // ---- Fichas sueltas (física de juguete: gravedad, rebote y desvanecerse) ----

  function release(tile, { velocity, spin, life = 1500, gravity = -2400, grow = 0 }) {
    const face = tile.faceMaterial.clone();
    const body = new THREE.MeshStandardMaterial({ color: BONE, roughness: 0.55, transparent: true });
    const group = new THREE.Group();
    const bodyMesh = new THREE.Mesh(tile.group.children[0].geometry, body);
    bodyMesh.castShadow = true;
    const faceMesh = new THREE.Mesh(tile.faceMesh.geometry, face);
    faceMesh.position.copy(tile.faceMesh.position);
    faceMesh.scale.copy(tile.faceMesh.scale);
    group.add(bodyMesh, faceMesh);
    group.position.copy(tile.group.position);
    group.rotation.copy(tile.group.rotation);
    group.scale.copy(tile.group.scale);
    scene.add(group);
    free.push({
      group, face, body, velocity, spin, life: ms(life), age: 0, gravity,
      grow, floor: KINDS[tile.kind].depth / 2, baseScale: group.scale.clone(),
    });
    tile.gone = true;
    tile.group.visible = false;
  }

  function updateFree(dt) {
    for (let i = free.length - 1; i >= 0; i--) {
      const body = free[i];
      body.age += dt * 1000;
      const { group, velocity, spin } = body;
      velocity.z += body.gravity * dt;
      group.position.addScaledVector(velocity, dt);
      if (body.gravity < 0 && group.position.z < body.floor) {
        // Rebota en el tapete perdiendo fuerza.
        group.position.z = body.floor;
        velocity.z = Math.abs(velocity.z) * 0.35;
        velocity.x *= 0.6;
        velocity.y *= 0.6;
        spin.multiplyScalar(0.5);
      }
      group.rotation.x += spin.x * dt;
      group.rotation.y += spin.y * dt;
      group.rotation.z += spin.z * dt;
      const t = Math.min(body.age / body.life, 1);
      group.scale.copy(body.baseScale).multiplyScalar(1 + body.grow * t);
      const opacity = t < 0.6 ? 1 : Math.max(0, 1 - (t - 0.6) / 0.4);
      body.body.opacity = opacity;
      body.face.opacity = opacity;
      body.face.alphaTest = opacity < 1 ? 0.01 : 0.5;
      group.updateMatrixWorld(true);
      if (t >= 1) {
        scene.remove(group);
        body.face.dispose();
        body.body.dispose();
        free.splice(i, 1);
      }
    }
  }

  // ---- Sincronización ----

  // Sincroniza las fichas 3D con las <img> del DOM.
  function sync(time) {
    // Reloj monótono: el raycasting sincroniza con performance.now() y el render con el
    // instante del fotograma, que puede ser un poco anterior.
    const now = Math.max(time, lastNow);
    const dt = Math.min((now - lastNow) / 1000, 0.05);
    lastNow = now;
    const current = [];
    const seen = new Set();
    for (const [kind, k] of Object.entries(KINDS)) {
      for (const img of document.querySelectorAll(k.selector)) {
        seen.add(img);
        current.push([img, kind]);
      }
    }
    // Primero se quitan las que ya no están: así una ficha jugada deja su pose antes de
    // que aparezca la de la mesa, aunque las dos cosas pasen en el mismo fotograma.
    for (const tile of [...tiles.values()]) if (!seen.has(tile.img)) dispose(tile, now);
    for (const [uid, played] of recent) if (now - played.time > POSE_TTL) recent.delete(uid);

    for (const [img, kind] of current) {
      // Aunque su sprite aún esté cargando: la ficha ya existe y se puede pulsar.
      let tile = tiles.get(img);
      if (!tile) {
        tile = create(img, kind);
        const goal = target(tile);
        tile.pos.copy(goal);
        if (animateNew) arrive(tile, now, goal);
      }
      updateLook(tile, now);
      updatePose(tile, now, dt);
    }
    animateNew = true;
    updateHalo(now);
    updateFree(dt);
    refreshAnimatedTextures(now);
  }

  // ---- Consultas y órdenes (entrada y efectos) ----

  function byUid(uid, kind = 'hand') {
    for (const tile of tiles.values()) if (tile.kind === kind && tile.img.dataset.uid === String(uid)) return tile;
    return null;
  }

  // Mallas de la mano que se pueden pulsar, con la ficha (uid) a la que pertenecen.
  function handMeshes() {
    const meshes = [];
    for (const tile of tiles.values()) {
      if (tile.kind === 'hand' && !tile.gone && tile.burn > 0.5) meshes.push(...tile.group.children);
    }
    return meshes;
  }

  function setHovered(uid) {
    hoveredUid = uid;
  }

  // Arrastre: agarrar, mover (px del escenario; `drop`: 'play', 'noPlay' o null) y soltar.
  function grab(uid, x, y) {
    const tile = byUid(uid);
    if (!tile || tile.gone) return false;
    tile.anim = null;
    tile.hold = false;
    if (tile.pendingSrc) applySrc(tile, tile.pendingSrc);
    drag = { tile, x, y, drop: null };
    return true;
  }

  function dragTo(x, y, dropKind = null) {
    if (!drag) return;
    drag.x = x;
    drag.y = y;
    drag.drop = dropKind;
  }

  // `hold`: se queda donde se soltó hasta `settle` (se está intentando jugar).
  function drop({ hold = false } = {}) {
    if (!drag) return;
    const { tile } = drag;
    drag = null;
    halo.visible = false;
    if (hold) tile.hold = true;
    else settle(tile);
  }

  // Vuelve a su sitio de la mano (no se jugó, o se cambió de sitio).
  function settle(tileOrUid) {
    const tile = typeof tileOrUid === 'object' ? tileOrUid : byUid(tileOrUid);
    if (!tile || tile.gone) return;
    tile.hold = false;
    fly(tile, lastNow, tile, { duration: 320, arc: 20, easing: ease.outBack });
  }

  const dragging = () => drag?.tile.img.dataset.uid ?? null;

  // ---- Dónde se ve cada ficha (px del escenario): para la interfaz DOM y la entrada ----

  // Rectángulo en pantalla de las 8 esquinas de la ficha (su caja local, girada).
  const corner = new THREE.Vector3();
  function rectOf(matrix, k) {
    let left = Infinity; let top = Infinity; let right = -Infinity; let bottom = -Infinity;
    for (let n = 0; n < 8; n++) {
      corner.set((n & 1 ? 0.5 : -0.5) * k.width, (n & 2 ? 0.5 : -0.5) * k.height, (n & 4 ? 0.5 : -0.5) * k.depth)
        .applyMatrix4(matrix);
      const p = toScreen(corner);
      left = Math.min(left, p.x); right = Math.max(right, p.x);
      top = Math.min(top, p.y); bottom = Math.max(bottom, p.y);
    }
    return { left, top, width: right - left, height: bottom - top };
  }

  // Donde se ve ahora (para el texto de ayuda).
  function screenRect(tile) {
    tile.group.updateMatrixWorld(true);
    return rectOf(tile.group.matrixWorld, KINDS[tile.kind]);
  }

  // Donde se verá en reposo (sin animación, hover ni arrastre): las zonas de soltar y el
  // orden de la mano no deben bailar con las fichas que vuelan.
  const restMatrix = new THREE.Matrix4();
  const restRotation = new THREE.Quaternion();
  function restRect(tile) {
    const goal = target(tile);
    restMatrix.compose(goal, restRotation.setFromEuler(tile.goalRot), ONE);
    return rectOf(restMatrix, KINDS[tile.kind]);
  }

  // Borde superior de la mano en pantalla (incluida la agarrada, en su sitio).
  function handTop() {
    let top = Infinity;
    for (const tile of tiles.values()) {
      if (tile.kind !== 'hand' || tile.gone) continue;
      top = Math.min(top, restRect(tile).top);
    }
    return Number.isFinite(top) ? top : null;
  }

  // Centro en pantalla de la ficha de una <img>, en reposo (para ordenar la mano al soltar).
  function screenX(img) {
    const tile = tiles.get(img);
    if (!tile) return null;
    const rect = restRect(tile);
    return rect.left + rect.width / 2;
  }

  // La TNT: la ficha sale volando desde la explosión, da vueltas, rebota y se desvanece.
  function blast(uid, center) {
    const tile = byUid(uid);
    if (!tile || tile.gone) return;
    const away = tile.group.position.clone().sub(center).setZ(0);
    if (away.lengthSq() < 1) away.set(Math.random() - 0.5, Math.random() - 0.5, 0);
    away.normalize().multiplyScalar(500 + Math.random() * 500);
    away.z = 600 + Math.random() * 400;
    const spin = new THREE.Vector3((Math.random() - 0.5) * 24, (Math.random() - 0.5) * 24, (Math.random() - 0.5) * 16);
    release(tile, { velocity: away, spin, life: 1600 });
  }

  // La cerveza: la ficha sube, crece y se desvanece.
  function drink(uid) {
    const tile = byUid(uid);
    if (!tile || tile.gone) return null;
    const position = tile.group.position.clone();
    release(tile, {
      velocity: new THREE.Vector3(0, 0, 260), spin: new THREE.Vector3(0, 0, 2.5), life: 900, gravity: 0, grow: 0.5,
    });
    return position;
  }

  // Las que se ven (las de fuera del tapete no echan partículas).
  const list = () => [...tiles.values()].filter((tile) => !tile.gone && tile.edge > 0);

  function clear() {
    for (const tile of [...tiles.values()]) dispose(tile, lastNow);
    for (const body of free.splice(0)) {
      scene.remove(body.group);
      body.face.dispose();
      body.body.dispose();
    }
    recent.clear();
    origins.clear();
    drag = null;
    halo.visible = false;
    animateNew = false;
  }

  return {
    sync, handMeshes, setHovered, clear, grab, dragTo, drop, settle, dragging, blast, drink, list, setOrigin,
    screenRect, handTop, screenX,
    byUid, byImg: (img) => tiles.get(img) ?? null, sizeOf: (tile) => KINDS[tile.kind],
    freeCount: () => free.length,
    onEvent: (fn) => { listener = fn; },
  };
}
