// Sonidos y música. Los <audio> están en scenes/game.html con su id.

import { $ } from './dom.js';

// Reproduce el <audio> `id`. Por defecto vuelve al principio.
export function play(id, { volume, from = 0, loop } = {}) {
  const audio = $(id);
  if (!audio) return null;
  if (volume != null) audio.volume = volume;
  if (loop != null) audio.loop = loop;
  if (from != null) {
    try { audio.currentTime = from; } catch { /* aún sin cargar */ }
  }
  const promise = audio.play();
  if (promise) promise.catch(() => {});
  return audio;
}

export function stop(id) {
  const audio = $(id);
  if (audio) audio.pause();
}

export function setVolume(id, volume) {
  const audio = $(id);
  if (audio) audio.volume = volume;
}

// ---- Música ----
// Dos pistas sincronizadas: la base y su capa "con efectos", que sube con el combo.

const BASE_VOLUME = 0.3;
let track = 1;

const base = () => $(`bmusic${track}`);
const layer = () => $(`bmusic${track}_effect`);

export function startMusic() {
  track = Math.random() < 0.5 ? 1 : 2;
  play(`bmusic${track}`, { volume: BASE_VOLUME, loop: true });
  play(`bmusic${track}_effect`, { volume: 0, loop: true });
  play('atmos', { volume: 0.03, loop: true });
}

// Volúmenes de la base y de la capa de efectos (intensidad del combo).
export function setMusic(baseVolume, layerVolume) {
  if (base()) base().volume = baseVolume;
  if (layer()) layer().volume = layerVolume;
}

export function resetMusic() {
  setMusic(BASE_VOLUME, 0);
}

// Pantalla de ganancias: la base baja de 0.5 a 0.1 en 5 pasos de 200 ms (sin bloquear).
export function duckMusic() {
  [0.5, 0.4, 0.3, 0.2, 0.1].forEach((volume, i) => {
    setTimeout(() => {
      const audio = base();
      if (!audio) return;
      // En pausa se cambia el volumen que se restaurará al reanudar.
      if (savedVolumes && savedVolumes.has(audio)) savedVolumes.set(audio, volume);
      else audio.volume = volume;
    }, i * 200);
  });
}

// ---- Pausa ----
// Baja todo lo que suena (salvo el ambiente) y guarda los volúmenes para restaurarlos.

let savedVolumes = null;

export function duckForPause() {
  savedVolumes = new Map();
  const playing = [...document.querySelectorAll('audio')]
    .filter((audio) => !audio.paused && audio.id !== 'atmos');
  playing.forEach((audio) => savedVolumes.set(audio, audio.volume));
  [0.5, 0.4, 0.3, 0.2, 0.1].forEach((volume, i) => {
    setTimeout(() => {
      if (!savedVolumes) return;
      savedVolumes.forEach((original, audio) => { audio.volume = Math.min(original, volume); });
    }, i * 200);
  });
}

export function restoreAfterPause() {
  if (!savedVolumes) return;
  savedVolumes.forEach((volume, audio) => { audio.volume = volume; });
  savedVolumes = null;
}
