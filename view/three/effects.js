// Efectos de la vista 3D: partículas, temblor de cámara y destellos.
//
// Escucha los avisos de view/dom/fx.js (los lanza la cola de eventos y la caja) y los
// aterrizajes de las fichas (tiles.js). Además, cada fotograma, las fichas especiales
// echan sus propias partículas: llamas el fuego, chispas la TNT, burbujas y brillo la
// cerveza, destellos azules el imán y arcoíris las x2.
// Es todo presentación: no toca el estado ni los tiempos de la cola.
//
// El canvas está DEBAJO de la interfaz DOM: lo que nace en el centro de la caja, de la
// oferta o del objeto equipado quedaría tapado por sus sprites. Por eso esos efectos
// salen del borde del elemento hacia fuera, y la oferta (bajo la pantalla oscura del
// filtro) no lleva partículas.

import * as THREE from 'three';
import { onFx } from '../dom/fx.js';
import { stageRect } from '../dom/stage.js';
import { kindOf } from '../dom/sprites.js';
import { createParticles } from './particles.js';
import { createHalo } from './tiles.js';
import { ms } from './anim.js';

const FIRE = [0xffe066, 0xffa030, 0xff5020];
const SPARK = [0xffffff, 0xffe080, 0xffb040];
const GOLD = [0xfff2a0, 0xffd040, 0xffffff];
const MAGNET = [0x80c0ff, 0xc0e0ff, 0x4080ff];
const DEMON = [0xff3040, 0xa020ff, 0xff8090];
const RAINBOW = [0xff6060, 0xffc040, 0xfff060, 0x60ff80, 0x60c0ff, 0xc080ff];
const DUST = [0xd8e0d0, 0xb8c8b8, 0xa0b4a4];
const SMOKE = [0x3a3a3a, 0x555555, 0x2a2a2a];
const WOOD = [0x8a5a30, 0x6a4020, 0xb07840];

const ITEM_COLORS = {
  blank: [0xffffff, 0xe8f0ff],
  demon: DEMON,
  magnetic: MAGNET,
};

// Partículas por segundo que echa cada ficha especial (por tipo de ficha del modelo).
const IDLE = {
  f: { rate: 22, emit: 'flame' },
  e: { rate: 7, emit: 'fuse' },
  c: { rate: 5, emit: 'bubble' },
  n: { rate: 4, emit: 'magnet' },
  p: { rate: 4, emit: 'magnet' },
};

const rand = (a, b) => a + Math.random() * (b - a);

export function createEffects({ scene, tiles, screenToTable, kick, flashAt }) {
  const glow = createParticles(scene, { max: 3000, additive: true });
  const dust = createParticles(scene, { max: 1500, additive: false });
  const timed = [];               // emisores con fecha de fin: { until, tick(dt) }
  const halos = new Map();        // ficha de cerveza -> halo dorado
  const fuses = new Set();        // <img> de la TNT con la mecha encendida
  const idleCarry = new Map();    // ficha -> fracción de partícula pendiente
  let explosion = new THREE.Vector3();
  let unsubscribe = null;

  // ---- Utilidades de posición ----

  // Un punto de la ficha en sus coordenadas locales (x a lo ancho, y a lo alto, z hacia
  // la cara), pasado al mundo: vale tumbada en la mesa y de pie en la mano del jugador.
  const local = new THREE.Vector3();
  function onTile(tile, x, y, z) {
    const p = tile.group.localToWorld(local.set(x, y, z));
    return { x: p.x, y: p.y, z: p.z };
  }

  // Centro de la cara de la ficha.
  const tileTop = (tile) => onTile(tile, 0, 0, tiles.sizeOf(tile).depth / 2 + 2);

  // Un punto al azar sobre la cara de la ficha.
  function onFace(tile, margin = 0.8) {
    const k = tiles.sizeOf(tile);
    return onTile(tile, rand(-0.5, 0.5) * k.width * margin, rand(-0.5, 0.5) * k.height * margin, k.depth / 2 + 2);
  }

  // Centro y medidas (en la mesa) de un rectángulo de la pantalla (px del escenario).
  function screenBox(rect, height = 0) {
    const a = screenToTable(rect.left, rect.top, height).clone();
    const b = screenToTable(rect.left + rect.width, rect.top + rect.height, height).clone();
    return { center: a.clone().add(b).multiplyScalar(0.5), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) };
  }

  // Lo mismo para un elemento DOM; null si está oculto.
  function elementBox(element, height = 0) {
    if (!element) return null;
    const client = element.getBoundingClientRect();
    if (!client.width && !client.height) return null;
    return screenBox(stageRect(element), height);
  }

  // Chispas que salen del contorno de un rectángulo hacia fuera (visibles aunque el
  // elemento DOM tape su interior).
  function sparkRing(at, { width, height, count = 40, colors = GOLD, speed = [150, 420] }) {
    for (let n = 0; n < count; n++) {
      const angle = (n / count) * Math.PI * 2 + rand(-0.1, 0.1);
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      glow.emit({
        x: at.x + dx * width / 2, y: at.y + dy * height / 2, z: (at.z ?? 0) + 20, count: 1,
        dir: [dx, dy, 0.4], spread: 0.25, speed, colors, sizes: [5, 10], lifeMs: [350, 800], dragPerSecond: 0.8,
      });
    }
  }

  // ---- Recetas ----

  function burst(at, { count, colors, speed = [120, 360], sizes = [5, 10], lifeMs = [350, 800], up = 120, spread = 1, gravityZ = -300 }) {
    glow.emit({ ...at, count, colors, speed, sizes, lifeMs, up, spread, gravityZ, dragPerSecond: 0.7 });
  }

  // Polvo en anillo alrededor de un rectángulo (fichas que aterrizan, la caja).
  function dustRing(at, { width, height, count = 18, speed = [80, 200], colors = DUST, sizes = [6, 11] }) {
    for (let n = 0; n < count; n++) {
      const angle = (n / count) * Math.PI * 2 + rand(-0.2, 0.2);
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      dust.emit({
        x: at.x + dx * width / 2, y: at.y + dy * height / 2, z: 4, count: 1,
        dir: [dx, dy, 0.25], spread: 0.25, speed, colors, sizes, lifeMs: [300, 650], dragPerSecond: 0.95,
      });
    }
  }

  const EMITTERS = {
    flame(tile) {
      const p = onFace(tile, 0.7);
      glow.emit({
        ...p, count: 1, dir: [0, 0, 1], spread: 0.3, speed: [40, 110], colors: FIRE, fadeTo: 0x601008,
        sizes: [5, 10], lifeMs: [350, 750], gravityZ: 80, dragPerSecond: 0.5,
      });
    },
    fuse(tile) {
      // La mecha de la TNT asoma por un extremo de la ficha (arriba en la mano; a la
      // izquierda en la mesa, donde la ficha está girada).
      const k = tiles.sizeOf(tile);
      const vertical = tile.kind === 'hand';
      const top = onTile(tile, vertical ? 0 : -k.width * 0.35, vertical ? k.height * 0.38 : 0, k.depth / 2 + 4);
      glow.emit({
        ...top,
        count: 1, dir: [0, 0, 1], spread: 0.9, speed: [60, 220], colors: SPARK, sizes: [3, 6],
        lifeMs: [200, 450], gravityZ: -500, dragPerSecond: 0.6,
      });
    },
    bubble(tile) {
      const p = onFace(tile, 0.5);
      dust.emit({
        ...p, count: 1, dir: [0, 0, 1], spread: 0.15, speed: [30, 70], colors: [0xfff8e0, 0xffffff],
        sizes: [4, 7], lifeMs: [500, 900], gravityZ: 40, dragPerSecond: 0.3,
      });
      glow.emit({ ...onFace(tile), count: 1, spread: 1, speed: [10, 40], colors: GOLD, sizes: [3, 5], lifeMs: [300, 600] });
    },
    magnet(tile) {
      glow.emit({ ...onFace(tile, 1.1), count: 1, spread: 1, speed: [20, 70], colors: MAGNET, sizes: [3, 6], lifeMs: [250, 550] });
    },
    rainbow(tile) {
      glow.emit({ ...onFace(tile, 1), count: 1, spread: 1, speed: [20, 80], up: 40, colors: RAINBOW, sizes: [4, 7], lifeMs: [300, 650] });
    },
  };

  // ---- Avisos de la cola ----

  const HANDLERS = {
    bottle({ uid }) {
      const at = tiles.drink(uid);
      if (!at) return;
      burst(at, { count: 40, colors: GOLD, speed: [80, 260], up: 200 });
      dust.emit({ ...at, count: 25, spread: 0.6, dir: [0, 0, 1], speed: [60, 180], colors: [0xffffff, 0xfff8e0], sizes: [5, 9], lifeMs: [500, 1000], gravityZ: 60 });
    },
    score({ img, points = 0, x2 = false }) {
      const tile = tiles.byImg(img);
      kick(Math.min(0.12 + points * 0.025, 0.45));
      if (!tile) return;
      const count = Math.min(8 + points * 3, 60);
      // Las chispas salen cuando la ficha ya ha aterrizado (puede estar aún en el aire).
      after(260, () => burst(tileTop(tile), { count, colors: x2 ? RAINBOW : GOLD, speed: [100, 300] }));
    },
    fuse({ img }) {
      fuses.add(img);
    },
    explosion({ img }) {
      fuses.delete(img);
      const tile = tiles.byImg(img);
      const at = tile ? tileTop(tile) : { x: 0, y: 0, z: 20 };
      explosion = new THREE.Vector3(at.x, at.y, 0);
      burst(at, { count: 160, colors: [...FIRE, ...SPARK], speed: [250, 900], sizes: [6, 14], lifeMs: [300, 900], up: 300 });
      dust.emit({ ...at, count: 70, spread: 1, dir: [0, 0, 1], up: 120, speed: [60, 260], colors: SMOKE, sizes: [12, 24], lifeMs: [700, 1500], gravityZ: 60, dragPerSecond: 0.8 });
      flashAt(at.x, at.y, 1.2, 0xffa050);
      kick(1);
    },
    blast({ uid }) {
      tiles.blast(uid, explosion);
    },
    burn({ uid, cause }) {
      const tile = tiles.byUid(uid);
      if (!tile) return;
      // Llamas mientras se consume (y un chispazo azul si es el último fuego del objeto).
      const colors = cause === 'lastBurn' ? [0xa0e0ff, ...FIRE] : FIRE;
      let carry = 0;
      timed.push({
        until: performance.now() + ms(700),
        tick(dt) {
          if (tile.gone || tile.burn <= 0.02) return;
          carry += 180 * dt; // ~3 por fotograma a 60 Hz, igual a cualquier frecuencia
          for (; carry >= 1; carry -= 1) {
            glow.emit({ ...onFace(tile, 0.9), count: 1, dir: [0, 0, 1], spread: 0.35, speed: [60, 160], colors, fadeTo: 0x401008, sizes: [6, 12], lifeMs: [300, 700], gravityZ: 120 });
          }
          if (Math.random() < 0.4) dust.emit({ ...onFace(tile), count: 1, dir: [0, 0, 1], spread: 0.3, speed: [30, 80], colors: SMOKE, sizes: [8, 14], lifeMs: [500, 1000], gravityZ: 50 });
        },
      });
    },
    transform({ uid, cause }) {
      const tile = tiles.byUid(uid);
      if (!tile) return;
      burst(tileTop(tile), { count: 30, colors: cause === 'demon' ? DEMON : MAGNET, speed: [80, 260], up: 160 });
    },
    itemUsed({ item, img }) {
      const box = elementBox(img, 30);
      if (!box) return;
      // La ficha blanca saldrá de aquí, aunque el objeto se oculte antes de que aparezca.
      if (item === 'blank') tiles.setOrigin('blank', box.center);
      sparkRing(box.center, { width: box.width * 0.9, height: box.height * 0.9, count: 36, colors: ITEM_COLORS[item] || GOLD, speed: [100, 300] });
    },
    boxLanded() {
      // Las medidas son de pantalla (px del escenario): se pasan a la mesa con la cámara.
      const box = screenBox({ left: 510, top: 490, width: 900, height: 420 }, 0);
      dustRing(box.center, { width: box.width, height: box.height, count: 60, speed: [150, 420], sizes: [10, 20] });
      kick(0.8);
    },
    boxOpened() {
      // El sprite de la caja tapa el centro (aprox. 630x480 px del escenario).
      const box = screenBox({ left: 640, top: 300, width: 640, height: 480 }, 40);
      sparkRing(box.center, { width: box.width, height: box.height, count: 90, speed: [200, 560] });
      flashAt(box.center.x, box.center.y, 0.8, 0xfff0b0);
      kick(0.3);
    },
    boxDestroyed() {
      const at = screenToTable(960, 600, 20).clone();
      dust.emit({ ...at, count: 90, spread: 1, dir: [0, 0, 1], up: 200, speed: [200, 650], colors: WOOD, sizes: [8, 16], lifeMs: [500, 1100], gravityZ: -600, dragPerSecond: 0.5, jitter: 200 });
      kick(0.5);
    },
  };

  function after(delay, fn) {
    timed.push({ start: performance.now() + ms(delay), until: performance.now() + ms(delay), tick: fn, once: true });
  }

  function onTileEvent(type, { tile, strength }) {
    if (type !== 'land') return;
    const k = tiles.sizeOf(tile);
    dustRing(tile.group.position, { width: k.width * 1.1, height: k.height * 1.1, count: Math.round(10 + strength * 24) });
    kick(strength * 0.35);
  }

  // ---- Cada fotograma ----

  function update(now, dt) {
    for (let i = timed.length - 1; i >= 0; i--) {
      const emitter = timed[i];
      if (emitter.once) {
        if (now >= emitter.start) {
          emitter.tick();
          timed.splice(i, 1);
        }
        continue;
      }
      emitter.tick(dt);
      if (now >= emitter.until) timed.splice(i, 1);
    }

    const alive = new Set();
    for (const tile of tiles.list()) {
      alive.add(tile);
      const kindId = tile.img.dataset.id;
      if (kindId && kindOf(kindId) === 'c') bottleHalo(tile, now);
      if (tile.burn < 1) continue;
      const kind = tile.img.dataset.id ? kindOf(tile.img.dataset.id) : 'normal';
      const idle = IDLE[kind];
      const rainbow = tile.img.classList.contains('x2') || tile.img.classList.contains('x2h');
      const lit = fuses.has(tile.img);
      const rate = (idle?.rate ?? 0) + (rainbow ? 5 : 0) + (lit ? 60 : 0);
      if (rate > 0) {
        let carry = (idleCarry.get(tile) ?? Math.random()) + rate * dt;
        while (carry >= 1) {
          carry -= 1;
          if (lit) EMITTERS.fuse(tile);
          else if (idle && (!rainbow || Math.random() < idle.rate / rate)) EMITTERS[idle.emit](tile);
          else EMITTERS.rainbow(tile);
        }
        idleCarry.set(tile, carry);
      }
    }
    for (const tile of idleCarry.keys()) if (!alive.has(tile)) idleCarry.delete(tile);
    for (const [tile, halo] of halos) {
      if (alive.has(tile)) continue;
      scene.remove(halo);
      halo.material.dispose();
      halos.delete(tile);
    }
    for (const img of fuses) if (!img.isConnected) fuses.delete(img);

    glow.update(dt);
    dust.update(dt);
  }

  // Brillo de la cerveza: un halo dorado que late bajo la ficha.
  function bottleHalo(tile, now) {
    let halo = halos.get(tile);
    if (!halo) {
      halo = createHalo();
      halo.material.color.set(0xffc840);
      halo.visible = true;
      scene.add(halo);
      halos.set(tile, halo);
    }
    const k = tiles.sizeOf(tile);
    const s = tile.group.scale;
    // Pegado a la espalda de la ficha y con su giro: bajo ella en la mesa, detrás si está
    // de pie en la mano del jugador.
    halo.position.copy(tile.group.localToWorld(local.set(0, 0, -k.depth / 2 + 1.2 / Math.max(s.z, 0.001))));
    halo.quaternion.copy(tile.group.quaternion);
    // `s` ya incluye la quema (el grupo se encoge): el halo se apaga con la ficha.
    halo.scale.set(Math.max(k.width * 1.9 * s.x, 0.001), Math.max(k.height * 1.45 * s.y, 0.001), 1);
    halo.material.opacity = (0.45 + Math.sin(now / 260) * 0.2) * Math.min(tile.burn, 1);
    halo.updateMatrixWorld();
  }

  function attach() {
    unsubscribe ||= onFx((type, data) => HANDLERS[type]?.(data));
    tiles.onEvent(onTileEvent);
  }

  function detach() {
    unsubscribe?.();
    unsubscribe = null;
    tiles.onEvent(() => {});
    clear();
  }

  function clear() {
    glow.clear();
    dust.clear();
    timed.length = 0;
    fuses.clear();
    idleCarry.clear();
    for (const halo of halos.values()) {
      scene.remove(halo);
      halo.material.dispose();
    }
    halos.clear();
  }

  function setScale(value) {
    glow.setScale(value);
    dust.setScale(value);
  }

  return { attach, detach, update, setScale, counts: () => ({ glow: glow.count(), dust: dust.count() }) };
}
