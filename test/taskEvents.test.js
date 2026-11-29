import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Los eventos de una tarea pasan por emit/tell, que descartan los de una tarea cancelada.
// emit tiene que delegar en sendTaskEvent: si se llama a sí misma, cada evento revienta la pila.
test('tareas: emit y tell delegan en los envíos reales', () => {
  const source = fs.readFileSync(new URL('../server/index.js', import.meta.url), 'utf8');
  const emit = source.match(/const emit = \(data\) => \{([^}]*)\};/);
  const tell = source.match(/const tell = \(data\) => \{([^}]*)\};/);
  assert.ok(emit && tell, 'emit y tell existen');
  assert.match(emit[1], /sendTaskEvent\(owner, data\)/);
  assert.doesNotMatch(emit[1], /\bemit\(/);
  assert.match(tell[1], /sendToUser\(owner, data\)/);
  assert.doesNotMatch(tell[1], /\btell\(/);
});
