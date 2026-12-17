// Escena Three.js de la mesa: renderer, cámara cenital, tapete, luces y temblor de cámara.
//
// El canvas vive dentro de #stage (1920x1080, escalado por #scaler), debajo de la
// interfaz DOM. La cámara está colocada para que, en el plano de la mesa (z = 0), una
// unidad del mundo sea aproximadamente un píxel del escenario: así las fichas 3D se
// pueden colocar donde la vista DOM pone las suyas.
//
// Hay dos cámaras iguales: `layout` no se mueve nunca y sirve para pasar de px del
// escenario a la mesa (dónde va cada ficha); `camera` es la que dibuja y la que tiembla
// con los golpes. Si las fichas se colocaran con la cámara que tiembla, seguirían pegadas
// a la pantalla y solo temblaría el tapete.

import * as THREE from 'three';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../dom/stage.js';

// Cámara cenital: casi vertical, con una ligera inclinación para que se note el grosor.
export const CAMERA = {
  fov: 30,          // grados, vertical
  tilt: 8,          // grados desde la vertical (0 = cenital puro)
};

const TABLE_TEXTURE = '../sprites/UI/backgrounds/tapete.png';
const TABLE_MARGIN = 1.12; // el tapete sobresale del encuadre (inclinación y temblor)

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
  scene.background = new THREE.Color(0x1a2626);

  // El escenario es siempre 16:9 (#scaler lo encaja en la ventana con bandas), así que el
  // aspect de la cámara es fijo; al redimensionar solo cambia la resolución del canvas.
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, STAGE_WIDTH / STAGE_HEIGHT, 10, 10000);
  const distance = (STAGE_HEIGHT / 2) / Math.tan(THREE.MathUtils.degToRad(CAMERA.fov / 2));
  const tilt = THREE.MathUtils.degToRad(CAMERA.tilt);
  camera.position.set(0, -distance * Math.sin(tilt), distance * Math.cos(tilt));
  camera.up.set(0, 1, 0);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(); // los rayos se lanzan también antes del primer render
  const layout = camera.clone();
  const basePosition = camera.position.clone();

  // Tapete.
  const tableTexture = pixelTexture(new THREE.TextureLoader().load(TABLE_TEXTURE));
  const table = new THREE.Mesh(
    new THREE.PlaneGeometry(STAGE_WIDTH * TABLE_MARGIN, STAGE_HEIGHT * TABLE_MARGIN),
    new THREE.MeshStandardMaterial({ map: tableTexture, roughness: 1, metalness: 0 }),
  );
  table.receiveShadow = true;
  scene.add(table);

  // Luz: ambiente suave y una lámpara arriba a la izquierda que proyecta sombras.
  const ambient = new THREE.HemisphereLight(0xffffff, 0x334444, 1.3);
  ambient.position.set(0, 0, 1); // "cielo" hacia la cámara: aquí arriba es +Z, no +Y
  scene.add(ambient);
  const lamp = new THREE.DirectionalLight(0xfff4e0, 1.6);
  lamp.position.set(-600, 500, 1600);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  Object.assign(lamp.shadow.camera, { left: -1100, right: 1100, top: 700, bottom: -700, near: 100, far: 4000 });
  lamp.shadow.radius = 4;
  lamp.shadow.bias = -0.0005;
  scene.add(lamp);

  // Destello (explosión, caja): una luz puntual apagada que se enciende un instante.
  // Existe desde el principio para no recompilar los shaders al encenderla.
  const flashLight = new THREE.PointLight(0xffaa55, 0, 1100, 0);
  flashLight.position.set(0, 0, 260);
  scene.add(flashLight);

  // Píxel del escenario -> punto del plano z = height (por defecto, la mesa).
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

  // Dónde va algo que en el escenario está en (x, y): con la cámara fija.
  // Devuelve un vector compartido: cópialo si lo vas a guardar.
  function stageToTable(x, y, height = 0) {
    plane.constant = -height;
    setRay(x, y, layout).ray.intersectPlane(plane, hit);
    return hit;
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
    updateCamera(0, 0);
  }

  // dt en segundos. Ruido suave con senos de frecuencias distintas (sin saltos bruscos).
  function updateCamera(now, dt) {
    trauma = Math.max(0, trauma - SHAKE.decayPerSecond * dt);
    flash = Math.max(0, flash - 3.5 * dt);
    flashLight.intensity = flash * 3;
    const amount = trauma * trauma;
    const t = now / 1000;
    const nx = Math.sin(t * 41) * 0.6 + Math.sin(t * 67 + 1.3) * 0.4;
    const ny = Math.sin(t * 47 + 2.1) * 0.6 + Math.sin(t * 73 + 0.4) * 0.4;
    const nr = Math.sin(t * 37 + 0.7);
    camera.position.copy(basePosition);
    camera.position.x += nx * SHAKE.offset * amount;
    camera.position.y += ny * SHAKE.offset * amount;
    camera.lookAt(camera.position.x - basePosition.x, camera.position.y - basePosition.y, 0);
    camera.rotateZ(nr * SHAKE.roll * amount);
    camera.updateMatrixWorld();
  }

  // Resolución del canvas = tamaño en pantalla, para que el pixel-art no se emborrone.
  // Devuelve cuántos px de pantalla ocupa una unidad a distancia 1 (para las partículas).
  function setResolution(stageScale) {
    const ratio = Math.max(stageScale * window.devicePixelRatio, 0.5);
    renderer.setPixelRatio(ratio);
    renderer.setSize(STAGE_WIDTH, STAGE_HEIGHT, false);
    return (STAGE_HEIGHT * ratio) / (2 * Math.tan(THREE.MathUtils.degToRad(CAMERA.fov / 2)));
  }

  return { canvas, renderer, scene, camera, setRay, stageToTable, setResolution, kick, flashAt, updateCamera, resetCamera };
}
