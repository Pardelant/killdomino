// Fichas 3D generadas por código: una caja con bordes redondeados (el canto de hueso) y
// el sprite actual en la cara de arriba.
//
// No guardan estado del juego. Cada fotograma se sincronizan con las fichas de la vista
// DOM (#manoJugada y #contenedor), que siguen existiendo aunque invisibles:
// - la posición sale del centro de su <img>, así que el reparto, el deslizamiento de la
//   mesa, la caja y el temblor de la TNT se heredan tal cual;
// - el aspecto sale de su sprite y sus clases (x2, flipped, quemado, rechazo).
// Los tintes se dan en sRGB (como el CSS del 2D); Three.js trabaja en lineal.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { stageRect } from '../dom/stage.js';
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

// ---- Fichas ----

export function createTiles({ scene, stageToTable }) {
  const tiles = new Map(); // <img> -> tile
  let hoveredUid = null;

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
    const tile = { img, kind, group, faceMesh, faceMaterial, src: img.src, burnStart: null };
    // Para el raycasting: cada malla sabe a qué ficha pertenece.
    bodyMesh.userData.tile = tile;
    faceMesh.userData.tile = tile;
    scene.add(group);
    tiles.set(img, tile);
    return tile;
  }

  function dispose(tile) {
    scene.remove(tile.group);
    tile.faceMaterial.dispose();
    tiles.delete(tile.img);
  }

  function updateLook(tile, now) {
    const { img, faceMesh, faceMaterial } = tile;
    if (img.src !== tile.src) {
      tile.src = img.src;
      faceMaterial.map = textureFor(img.src);
      faceMaterial.needsUpdate = true;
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
    let scale = 1;
    if (img.classList.contains('burn-effect')) color.setRGB(0.35, 0.22, 0.15, THREE.SRGBColorSpace);
    if (img.classList.contains('burn-effect-active')) {
      tile.burnStart ??= now;
      scale = Math.max(0, 1 - (now - tile.burnStart) / BURN_MS);
    }
    tile.group.scale.setScalar(Math.max(scale, 0.001));
  }


  function updatePosition(tile, now) {
    const rect = stageRect(tile.img);
    const k = KINDS[tile.kind];
    // El centro del <img> en pantalla es donde debe verse la cara de arriba de la ficha.
    const point = stageToTable(rect.left + rect.width / 2, rect.top + rect.height / 2, k.depth);
    let lift = 0;
    if (tile.kind === 'hand' && tile.img.dataset.uid === hoveredUid) {
      lift = HOVER_LIFT + Math.sin(now / 95) * HOVER_BOB;
    }
    tile.group.position.set(point.x, point.y, k.depth / 2 + lift);
    // El raycasting puede llegar antes del siguiente render (o con la ventana en segundo
    // plano, sin requestAnimationFrame): las matrices tienen que estar al día ya.
    tile.group.updateMatrixWorld(true);
  }

  // Sincroniza las fichas 3D con las <img> del DOM. Devuelve las de la mano (raycasting).
  function sync(now) {
    const seen = new Set();
    for (const [kind, k] of Object.entries(KINDS)) {
      for (const img of document.querySelectorAll(k.selector)) {
        // Aunque su sprite aún esté cargando: la ficha ya existe y se puede pulsar.
        seen.add(img);
        const tile = tiles.get(img) || create(img, kind);
        updateLook(tile, now);
        updatePosition(tile, now);
      }
    }
    for (const tile of [...tiles.values()]) if (!seen.has(tile.img)) dispose(tile);
    refreshAnimatedTextures(now);
  }

  // Mallas de la mano, con la ficha (uid) a la que pertenecen.
  function handMeshes() {
    const meshes = [];
    for (const tile of tiles.values()) {
      if (tile.kind === 'hand' && tile.group.scale.x > 0.5) meshes.push(...tile.group.children);
    }
    return meshes;
  }

  function setHovered(uid) {
    hoveredUid = uid;
  }

  function clear() {
    for (const tile of [...tiles.values()]) dispose(tile);
  }

  return { sync, handMeshes, setHovered, clear };
}
