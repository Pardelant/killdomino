// Mini framework de tests sin dependencias. Funciona igual en Node y en el navegador.
// Los archivos *.test.js solo registran tests con test(); run.js los ejecuta con run().

const registered = [];

// Registra un test. `fn` puede ser síncrona o devolver una promesa.
export function test(name, fn) {
  registered.push({ name, fn });
}

export class AssertionError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AssertionError';
  }
}

function show(value) {
  if (value === undefined) return 'undefined';
  if (typeof value === 'number' && Object.is(value, -0)) return '-0';
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function fail(message, fallback) {
  throw new AssertionError(message ? `${message}: ${fallback}` : fallback);
}

function isEqual(a, b) {
  return a === b || (Number.isNaN(a) && Number.isNaN(b));
}

// Igualdad estructural estricta para valores JSON (arrays, objetos planos y primitivos).
function isDeepEqual(a, b) {
  if (isEqual(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((key) => Object.prototype.hasOwnProperty.call(b, key) && isDeepEqual(a[key], b[key]));
}

function errorMatches(error, expected) {
  if (expected === undefined) return true;
  if (expected instanceof RegExp) {
    const text = error && error.message !== undefined ? error.message : String(error);
    return expected.test(text);
  }
  if (typeof expected === 'function') {
    if (expected === Error || expected.prototype instanceof Error) return error instanceof expected;
    return expected(error) === true;
  }
  return false;
}

export const assert = {
  equal(actual, expected, message) {
    if (!isEqual(actual, expected)) fail(message, `se esperaba ${show(expected)} y llegó ${show(actual)}`);
  },
  notEqual(actual, expected, message) {
    if (isEqual(actual, expected)) fail(message, `no se esperaba ${show(expected)}`);
  },
  deepEqual(actual, expected, message) {
    if (!isDeepEqual(actual, expected)) fail(message, `se esperaba ${show(expected)} y llegó ${show(actual)}`);
  },
  notDeepEqual(actual, expected, message) {
    if (isDeepEqual(actual, expected)) fail(message, `no se esperaba ${show(expected)}`);
  },
  ok(value, message) {
    if (!value) fail(message, `se esperaba un valor verdadero y llegó ${show(value)}`);
  },
  // `expected` opcional: RegExp sobre el mensaje, clase de error o función validadora.
  throws(fn, expected, message) {
    let error;
    let threw = false;
    try {
      fn();
    } catch (err) {
      threw = true;
      error = err;
    }
    if (!threw) fail(message, 'se esperaba una excepción');
    if (!errorMatches(error, expected)) fail(message, `la excepción no coincide: ${error && error.message}`);
  },
};

// Ejecuta en orden todos los tests registrados. Devuelve una promesa con
// {passed, failed, results: [{name, ok, error}]}.
export async function run() {
  const results = [];
  for (const { name, fn } of registered) {
    try {
      await fn();
      results.push({ name, ok: true, error: null });
    } catch (err) {
      const error = err && err.message !== undefined ? err.message : String(err);
      results.push({ name, ok: false, error });
    }
  }
  const passed = results.filter((r) => r.ok).length;
  return { passed, failed: results.length - passed, results };
}
