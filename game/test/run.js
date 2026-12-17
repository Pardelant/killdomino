// Ejecuta todos los tests del modelo.
// Node: `npm test` (node game/test/run.js) imprime el resumen y pone exitCode = 1 si hay fallos.
// Navegador: game/test/index.html importa este módulo y lee `summary`.

import { run } from './harness.js';
import './pieces.test.js';
import './hand.test.js';
import './rat.test.js';
import './round.test.js';
import './items.test.js';
import './engine.test.js';
import './sim.test.js';

export const summary = await run();

for (const result of summary.results) {
  console.log(result.ok ? `ok    ${result.name}` : `FALLO ${result.name}\n      ${result.error}`);
}
console.log(`\n${summary.passed} correctos, ${summary.failed} fallidos`);

const isNode = typeof process !== 'undefined' && Boolean(process.versions && process.versions.node);
if (isNode && summary.failed > 0) process.exitCode = 1;
