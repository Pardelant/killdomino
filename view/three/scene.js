// Escena Three.js de la mesa: renderer, cámaras, mesa, luces y temblor de cámara.
//
// El canvas vive dentro de #stage (1920x1080, escalado por #scaler), debajo de la
// interfaz DOM.
//
// Tres cámaras:
// - `layout`: cenital y fija. En el plano de la mesa (z = 0) una unidad del mundo es un
//   píxel del escenario, así que con ella se pasa de la posición de una <img> DOM a su
//   sitio en la mesa (`stageToTable`). No se mueve nunca, se vea como se vea la mesa.
// - `view`: desde dónde se mira. Hay dos encuadres (`CAMERAS`): el del jugador, sentado
//   a la mesa, y el cenital (el mismo que `layout`). Se pasa de uno a otro con un
//   travelling corto. `screenToTable` lanza rayos desde aquí: para poner algo bajo un
//   punto de la pantalla (el ratón, un elemento del HUD).
// - `camera`: la que dibuja: `view` más el temblor de los golpes. Los rayos del ratón
//   (`setRay`) salen de ella, para pulsar lo que se ve.

import * as THREE from 'three';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../dom/stage.js';
import { ease, ms, progress } from './anim.js';

// Encuadre cenital: casi vertical, con una ligera inclinación para que se note el grosor.
export const CAMERA = {
  fov: 30,          // grados, vertical
  tilt: 8,          // grados desde la vertical (0 = cenital puro)
};

// Encuadres de `view`. El del jugador: sentado a su lado de la mesa (abajo en la vista
// cenital, -Y), mirando hacia la rata (+Y).
const top = (() => {
  const distance = (STAGE_HEIGHT / 2) / Math.tan(THREE.MathUtils.degToRad(CAMERA.fov / 2));
  const tilt = THREE.MathUtils.degToRad(CAMERA.tilt);
  return {
    fov: CAMERA.fov,
    position: new THREE.Vector3(0, -distance * Math.sin(tilt), distance * Math.cos(tilt)),
    target: new THREE.Vector3(0, 0, 0),
  };
})();

export const CAMERAS = {
  top,
  player: {
    fov: 42,
    position: new THREE.Vector3(-110, -1560, 900),
    target: new THREE.Vector3(-110, -60, 0),
  },
};

const CAMERA_MOVE_MS = 700;

const TABLE_TEXTURE = '../sprites/UI/backgrounds/tapete.png';
const TABLE_MARGIN = 1.12; // el tapete sobresale del encuadre cenital (inclinación y temblor)
const TABLE_WIDTH = STAGE_WIDTH * TABLE_MARGIN;
const TABLE_DEPTH = STAGE_HEIGHT * TABLE_MARGIN;
const RIM = { width: 70, height: 46, color: 0x4a2e1c };  // canto de madera de la mesa
const BACKGROUND = 0x120d0a;  // el bar a oscuras, más allá de la mesa

// Temblor de cámara por "trauma" (0..1): se suma con cada golpe y se disipa solo.
const SHAKE = { offset: 22, roll: 0.018, decayPerSecond: 1.5 };

// Textura de pixel-art: sin suavizado ni mipmaps, con los colores del sprite.
export function pixelTexture(texture) {
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createScene() {
  const canvas = document.createElement('canvas');
  canvas.id = 'mesa3d';
  canvas.width = STAGE_WIDTH;
  canvas.height = STAGE_HEIGHT;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(STAGE_WIDTH, STAGE_HEIGHT, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // PCFSoftShadowMap se retiró en r187

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BACKGROUND);
  // Lo lejano (el fondo del bar) se funde con la oscuridad; la mesa queda antes.
  scene.fog = new THREE.Fog(BACKGROUND, 2700, 4600);

  // El escenario es siempre 16:9 (#scaler lo encaja en la ventana con bandas), así que el
  // aspect es fijo; al redimensionar solo cambia la resolución del canvas.
  const aspect = STAGE_WIDTH / STAGE_HEIGHT;
  const makeCamera = (pose) => {
    const c = new THREE.PerspectiveCamera(pose.fov, aspect, 10, 12000);
    c.up.set(0, 1, 0);
    c.position.copy(pose.position);
    c.lookAt(pose.target);
    c.updateMatrixWorld();
    return c;
  };
  const layout = makeCamera(CAMERAS.top);
  const view = makeCamera(CAMERAS.top);
  const camera = makeCamera(CAMERAS.top); // los rayos se lanzan también antes del primer render

  // ---- Mesa: tapete, canto de madera y suelo ----
  const tableTexture = new THREE.TextureLoader().load(TABLE_TEXTURE);
  tableTexture.colorSpace = THREE.SRGBColorSpace;
  // De cerca, píxeles nítidos; de lejos (el fondo de la mesa con la cámara del jugador),
  // mipmaps para que el tramado del tapete no parpadee. (Three.js no aplica el filtro
  // anisótropo a las texturas con magFilter Nearest: se renuncia a él por el píxel duro.)
  tableTexture.magFilter = THREE.NearestFilter;
  tableTexture.minFilter = THREE.LinearMipmapLinearFilter;
  const table = new THREE.Mesh(
    new THREE.PlaneGeometry(TABLE_WIDTH, TABLE_DEPTH),
    new THREE.MeshStandardMaterial({ map: tableTexture, roughness: 1, metalness: 0 }),
  );
  table.receiveShadow = true;
  scene.add(table);

  const wood = new THREE.MeshStandardMaterial({ color: RIM.color, roughness: 0.7, metalness: 0 });
  const rims = [
    [TABLE_WIDTH + RIM.width * 2, RIM.width, 0, (TABLE_DEPTH + RIM.width) / 2],
    [TABLE_WIDTH + RIM.width * 2, RIM.width, 0, -(TABLE_DEPTH + RIM.width) / 2],
    [RIM.width, TABLE_DEPTH, (TABLE_WIDTH + RIM.width) / 2, 0],
    [RIM.width, TABLE_DEPTH, -(TABLE_WIDTH + RIM.width) / 2, 0],
  ];
  for (const [w, d, x, y] of rims) {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(w, d, RIM.height), wood);
    rim.position.set(x, y, RIM.height / 2 - 30); // asoma unos px sobre el tapete
    rim.castShadow = true;
    rim.receiveShadow = true;
    scene.add(rim);
  }
  // Cuerpo de la mesa bajo el tapete: con la cámara del jugador se ve su frente bajo el
  // canto cercano (sin él, se vería el suelo por debajo del tablero).
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(TABLE_WIDTH + RIM.width * 2, TABLE_DEPTH + RIM.width * 2, 300),
    new THREE.MeshStandardMaterial({ color: 0x2e1c10, roughness: 0.9, metalness: 0 }),
  );
  body.position.z = -150 - 1;
  body.receiveShadow = true;
  scene.add(body);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(12000, 12000),
    new THREE.MeshStandardMaterial({ color: 0x2a1d15, roughness: 1, metalness: 0 }),
  );
  floor.position.z = -420;
  floor.receiveShadow = true;
  scene.add(floor);

  // Luz: ambiente suave y una lámpara arriba a la izquierda que proyecta sombras.
  const ambient = new THREE.HemisphereLight(0xffffff, 0x334444, 1.3);
  ambient.position.set(0, 0, 1); // "cielo" hacia la cámara: aquí arriba es +Z, no +Y
  scene.add(ambient);
  const lamp = new THREE.DirectionalLight(0xfff4e0, 1.6);
  lamp.position.set(-600, 500, 1600);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  Object.assign(lamp.shadow.camera, { left: -1200, right: 1200, top: 760, bottom: -760, near: 100, far: 4000 });
  lamp.shadow.radius = 4;
  lamp.shadow.bias = -0.0005;
  scene.add(lamp);

  // Destello (explosión, caja): una luz puntual apagada que se enciende un instante.
  // Existe desde el principio para no recompilar los shaders al encenderla.
  const flashLight = new THREE.PointLight(0xffaa55, 0, 1100, 0);
  flashLight.position.set(0, 0, 260);
  scene.add(flashLight);

  // ---- Rayos ----
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hit = new THREE.Vector3();

  // Rayo desde lo que se ve (cámara que dibuja): para saber qué ficha hay bajo el ratón.
  function setRay(x, y, from = camera) {
    ndc.set((x / STAGE_WIDTH) * 2 - 1, 1 - (y / STAGE_HEIGHT) * 2);
    raycaster.setFromCamera(ndc, from);
    return raycaster;
  }

  function onPlane(from, x, y, height) {
    plane.constant = -height;
    if (!setRay(x, y, from).ray.intersectPlane(plane, hit)) {
      // Rayo paralelo o hacia arriba (por encima del horizonte): el punto más lejano útil.
      hit.copy(raycaster.ray.direction).multiplyScalar(4000).add(raycaster.ray.origin).setZ(height);
    }
    return hit;
  }

  // Dónde va una <img> DOM que está en (x, y) del escenario: con la cámara fija.
  // Devuelve un vector compartido: cópialo si lo vas a guardar.
  const stageToTable = (x, y, height = 0) => onPlane(layout, x, y, height);

  // Qué punto del plano z = height se ve bajo (x, y) de la pantalla (sin temblor).
  const screenToTable = (x, y, height = 0) => onPlane(view, x, y, height);

  // Qué punto del plano vertical y = depth se ve bajo (x, y): la fila de la mano de pie.
  const rowPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function screenToRow(x, y, depth) {
    rowPlane.constant = -depth;
    if (!setRay(x, y, view).ray.intersectPlane(rowPlane, hit)) return onPlane(view, x, y, 0);
    return hit;
  }

  // Punto del mundo -> px del escenario, tal como se ve.
  const projected = new THREE.Vector3();
  function toScreen(point) {
    projected.copy(point).project(camera);
    return { x: (projected.x + 1) / 2 * STAGE_WIDTH, y: (1 - projected.y) / 2 * STAGE_HEIGHT };
  }

  // ---- Encuadre (jugador / cenital) ----
  let mode = 'top';
  let move = null; // { from, to, start, duration }
  const pose = { fov: CAMERAS.top.fov, position: CAMERAS.top.position.clone(), target: CAMERAS.top.target.clone() };

  function setCameraMode(next, { instant = false } = {}) {
    if (!CAMERAS[next]) return;
    mode = next;
    const to = CAMERAS[next];
    if (instant) {
      move = null;
      Object.assign(pose, { fov: to.fov, position: to.position.clone(), target: to.target.clone() });
    } else {
      move = {
        from: { fov: pose.fov, position: pose.position.clone(), target: pose.target.clone() },
        to, start: performance.now(), duration: ms(CAMERA_MOVE_MS),
      };
    }
    applyView();
  }

  function applyView(now = performance.now()) {
    if (move) {
      const e = ease.inOutCubic(progress(now, move.start, move.duration));
      pose.fov = move.from.fov + (move.to.fov - move.from.fov) * e;
      pose.position.lerpVectors(move.from.position, move.to.position, e);
      pose.target.lerpVectors(move.from.target, move.to.target, e);
      if (e >= 1) move = null;
    }
    view.fov = pose.fov;
    view.position.copy(pose.position);
    view.lookAt(pose.target);
    view.updateProjectionMatrix();
    view.updateMatrixWorld();
  }

  // ---- Temblor y destello ----
  let trauma = 0;
  let flash = 0;

  function kick(amount) {
    trauma = Math.min(1, trauma + amount);
  }

  function flashAt(x, y, intensity = 1, color = 0xffaa55) {
    flashLight.position.set(x, y, 260);
    flashLight.color.set(color);
    flash = Math.max(flash, intensity);
  }

  // Sin temblor ni destello (al volver a la vista 3D no debe quedar nada de antes).
  function resetCamera() {
    trauma = 0;
    flash = 0;
    flashLight.intensity = 0;
    if (move) setCameraMode(mode, { instant: true });
    updateCamera(performance.now(), 0);
  }

  // dt en segundos. Ruido suave con senos de frecuencias distintas (sin saltos bruscos).
  const offset = new THREE.Vector3();
  const target = new THREE.Vector3();
  function updateCamera(now, dt) {
    applyView(now);
    trauma = Math.max(0, trauma - SHAKE.decayPerSecond * dt);
    flash = Math.max(0, flash - 3.5 * dt);
    flashLight.intensity = flash * 3;
    const amount = trauma * trauma;
    const t = now / 1000;
    const nx = Math.sin(t * 41) * 0.6 + Math.sin(t * 67 + 1.3) * 0.4;
    const ny = Math.sin(t * 47 + 2.1) * 0.6 + Math.sin(t * 73 + 0.4) * 0.4;
    const nr = Math.sin(t * 37 + 0.7);
    // El temblor desplaza la cámara en su propio plano (de lado y arriba/abajo).
    offset.set(nx, ny, 0).multiplyScalar(SHAKE.offset * amount).applyQuaternion(view.quaternion);
    camera.fov = view.fov;
    camera.position.copy(view.position).add(offset);
    camera.lookAt(target.copy(pose.target).add(offset));
    camera.rotateZ(nr * SHAKE.roll * amount);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  // Resolución del canvas = tamaño en pantalla, para que el pixel-art no se emborrone.
  let pixelRatio = 1;
  function setResolution(stageScale) {
    pixelRatio = Math.max(stageScale * window.devicePixelRatio, 0.5);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(STAGE_WIDTH, STAGE_HEIGHT, false);
  }

  // Cuántos px de pantalla ocupa una unidad a distancia 1 (tamaño de las partículas).
  const pointScale = () => (STAGE_HEIGHT * pixelRatio) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));

  return {
    canvas, renderer, scene, camera, setRay, stageToTable, screenToTable, screenToRow, toScreen, setResolution, pointScale,
    kick, flashAt, updateCamera, resetCamera, setCameraMode, cameraMode: () => mode,
  };
}
