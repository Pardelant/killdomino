// Escena Three.js de la mesa: renderer, cámara cenital, tapete y luces.
//
// El canvas vive dentro de #stage (1920x1080, escalado por #scaler), debajo de la
// interfaz DOM. La cámara está colocada para que, en el plano de la mesa (z = 0), una
// unidad del mundo sea aproximadamente un píxel del escenario: así las fichas 3D se
// pueden colocar donde la vista DOM pone las suyas.

import * as THREE from 'three';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../dom/stage.js';

// Cámara cenital: casi vertical, con una ligera inclinación para que se note el grosor.
export const CAMERA = {
  fov: 30,          // grados, vertical
  tilt: 8,          // grados desde la vertical (0 = cenital puro)
};

const TABLE_TEXTURE = '../sprites/UI/backgrounds/tapete.png';
const TABLE_MARGIN = 1.06; // el tapete sobresale un poco del encuadre por la inclinación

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

  // Píxel del escenario -> punto del plano z = height (por defecto, la mesa).
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hit = new THREE.Vector3();

  function setRay(x, y) {
    ndc.set((x / STAGE_WIDTH) * 2 - 1, 1 - (y / STAGE_HEIGHT) * 2);
    raycaster.setFromCamera(ndc, camera);
    return raycaster;
  }

  function stageToTable(x, y, height = 0) {
    plane.constant = -height;
    setRay(x, y).ray.intersectPlane(plane, hit);
    return hit;
  }

  // Resolución del canvas = tamaño en pantalla, para que el pixel-art no se emborrone.
  function setResolution(stageScale) {
    renderer.setPixelRatio(Math.max(stageScale * window.devicePixelRatio, 0.5));
    renderer.setSize(STAGE_WIDTH, STAGE_HEIGHT, false);
  }

  return { canvas, renderer, scene, camera, setRay, stageToTable, setResolution };
}
