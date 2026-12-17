// Configuración por defecto del modelo. Todos los números y tablas de las reglas viven aquí.
// Se congela entera (también las tablas anidadas) para que nadie la mute por accidente.

function deepFreeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

export const DEFAULT_CONFIG = deepFreeze({
  // Bolsa completa (dadosBase): 21 normales, 5 t, 6 f, 6 imanes, 1 TNT y 2 cervezas.
  bag: [
    '11', '12', '13', '14', '15', '16', '22', '23', '24', '25', '26',
    '33', '34', '35', '36', '44', '45', '46', '55', '56', '66',
    '12t', '23t', '34t', '56t', '16t',
    '01f', '02f', '03f', '04f', '05f', '06f',
    '01n', '02p', '03n', '04p', '05n', '06p',
    '00e', '00c', '00c',
  ],
  handSize: 7,             // fichas visibles al repartir
  hiddenSize: 3,           // fichas ocultas que se pueden robar
  betCombo: 0.5,           // dinero por punto de diferencia
  cleanHandMultiplier: 3,  // bonus si no se tocó la campana
  // Progresión de apuestas (D3). Valores provisionales: se calibrarán con sim.js.
  // D3, calibrado por simulación (docs/reglas/simulacion.md): apuestas 200 → 300 → 450.
  initialBet: 200,
  betMultiplier: 1.5,
  betsToWin: 3,
  startingCash: 100,
  x2Chance: 0.1,           // D1: probabilidad de x2 en cada ficha normal repartida
  // Cuántas fichas juega la rata: umbrales sobre un entero de 0 a 99.
  // Si la tirada es <= table[i], juega i + 1 fichas.
  ratCountTable: [50, 70, 80, 90, 99],
  ratCountTableLuck: [70, 80, 90, 95, 99],
  // D23: sin tedTalk.
  itemCatalog: ['luck', 'demon', 'coin', 'blank', 'lastBurn', 'mirror', 'magnetic'],
  coinRate: 0.1,           // D7: moneda = ceil(10 % del dinero)
  itemsOffered: 3,         // D22: objetos que ofrece cada caja
});
