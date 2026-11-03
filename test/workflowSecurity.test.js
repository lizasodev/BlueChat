import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';

// Analizador acotado al YAML de workflows: conserva la sangría e ignora comentarios
// y cuerpos de escalares multilínea (por ejemplo, scripts de run: |).
// Nombres de evento escritos en la misma línea que on:: un escalar, una lista [a, b] o las claves
// de primer nivel de un mapa {a: …, b: {…}}; los valores anidados (ramas, descripciones) no cuentan
function eventosEnLinea(valor) {
  const texto = valor.trim();
  if (!texto) return [];
  const quitarComillas = v => v.trim().replace(/^(['"])(.*)\1$/, '$2');
  if (!/^[[{]/.test(texto)) return [quitarComillas(texto)];
  const interior = texto.slice(1, texto.lastIndexOf(texto[0] === '[' ? ']' : '}'));
  const partes = [];
  let nivel = 0;
  let actual = '';
  for (const caracter of interior) {
    if ('[{'.includes(caracter)) nivel++;
    if (']}'.includes(caracter)) nivel--;
    if (caracter === ',' && nivel === 0) { partes.push(actual); actual = ''; } else actual += caracter;
  }
  partes.push(actual);
  return partes.map(p => quitarComillas(texto[0] === '{' ? p.split(':')[0] : p)).filter(Boolean);
}

function lineasYaml(texto) {
  const lineas = [];
  let bloque = null;
  for (const [indice, original] of texto.split(/\r?\n/).entries()) {
    if (!original.trim() || /^\s*#/.test(original)) continue;
    const sangria = original.match(/^ */)[0].length;
    if (bloque !== null && sangria > bloque) continue;
    bloque = null;
    const lista = /^\s*-\s+/.test(original);
    const contenido = original.trim().replace(/^-\s+/, '');
    lineas.push({ numero: indice + 1, sangria, lista, contenido });
    if (/^[\w-]+:\s*[|>][\d+-]*\s*(?:#.*)?$/.test(contenido)) {
      bloque = sangria + (lista ? 2 : 0);
    }
  }
  return lineas;
}

test('los workflows mantienen las garantías de seguridad de GitHub Actions', async () => {
  const directorio = new URL('../.github/workflows/', import.meta.url);
  const archivos = (await readdir(directorio)).filter(nombre => /\.ya?ml$/.test(nombre)).sort(); // GitHub ejecuta .yml y .yaml
  const errores = [];
  assert.ok(archivos.length, '.github/workflows/:1: no se encontraron workflows .yml ni .yaml');

  for (const archivo of archivos) {
    const lineas = lineasYaml(await readFile(new URL(archivo, directorio), 'utf8'));
    const error = (linea, mensaje) => errores.push(`.github/workflows/${archivo}:${linea}: ${mensaje}`);
    if (!lineas.some(l => l.sangria === 0 && /^(?:permissions|'permissions'|"permissions")\s*:/.test(l.contenido))) {
      error(1, 'falta permissions: en el nivel superior');
    }

    // Eventos: solo el valor de on: (escalar, lista o flujo) y sus claves directas; el texto de
    // descripciones o entradas de workflow_dispatch no es un evento
    const prohibido = /(?:^|[\s\[,{'"])pull_request_target(?=$|[\s\]},:'"])/;
    let enEventos = false;
    let sangriaEventos = null;
    for (const [indice, linea] of lineas.entries()) {
      const { contenido, sangria, numero } = linea;
      const limpio = contenido.replace(/\s+#.*$/, '');
      if (sangria === 0) {
        enEventos = /^(?:on|'on'|"on")\s*:/.test(contenido);
        sangriaEventos = null;
        if (enEventos && eventosEnLinea(limpio.replace(/^[^:]*:/, '')).includes('pull_request_target')) {
          error(numero, 'el evento pull_request_target está prohibido');
        }
      } else if (enEventos) {
        sangriaEventos ??= sangria;
        if (sangria === sangriaEventos && prohibido.test(limpio.replace(/:.*$/, linea.lista ? '' : ':'))) {
          error(numero, 'el evento pull_request_target está prohibido');
        }
      }

      // Solo formato de bloque: anclas, alias y mapas en flujo ({…}) esconderían eventos, pasos o
      // trabajos reutilizables (jobs: {x: {uses: …}}) al análisis por líneas, así que se rechazan
      const estructura = (linea.lista ? limpio : limpio.replace(/^(?:[^'":]|'[^']*'|"[^"]*")*?:\s*/, ''))
        .replace(/\$\{\{.*?\}\}/g, '');
      if (/^[&*][\w-]/.test(estructura) || (/^\[/.test(estructura) && /[{&*]/.test(estructura.replace(/'[^']*'|"[^"]*"/g, '')))) {
        error(numero, 'no uses anclas, alias ni mapas en flujo: escribe el YAML en formato de bloque');
        continue;
      }
      if (/^\{\s*[^}\s]/.test(estructura)) {
        error(numero, 'no uses mapas en flujo ({…}): escribe el YAML en formato de bloque');
        continue;
      }

      // Pasos en formato de flujo ({uses: …}): el análisis por líneas no los revisaría
      if (linea.lista && /^\{[^}]*\buses['"]?\s*:/.test(limpio)) {
        error(numero, 'escribe el paso en formato de bloque (uses: en su propia línea), no como {uses: …}');
        continue;
      }

      const uso = contenido.match(/^(?:uses|'uses'|"uses")\s*:\s*(.*?)\s*$/);
      if (!uso) continue;
      const valor = uso[1].replace(/\s+#.*$/, '').replace(/^(['"])(.*)\1$/, '$2');
      if (valor.startsWith('./') || valor.startsWith('docker://')) continue;
      if (!/^[\w.-]+\/[\w./-]+@[a-f\d]{40}$/i.test(valor)
          || !/\s+#\s+v\d[^\s]*\s*$/.test(uso[1])) {
        error(numero, 'la acción externa debe fijarse a un SHA de 40 hexadecimales y llevar un comentario # v…');
      }
      if (!/^actions\/checkout@/i.test(valor)) continue;

      // El bloque pertenece al paso completo: uses: puede ir antes o después de with:.
      let inicio = indice;
      while (inicio >= 0 && !(lineas[inicio].lista && lineas[inicio].sangria <= sangria)) inicio--;
      const paso = lineas[inicio];
      let fin = indice + 1;
      while (fin < lineas.length && lineas[fin].sangria > (paso?.sangria ?? sangria)) fin++;
      const propiedades = lineas.slice(inicio + 1, fin);
      if (paso) propiedades.unshift({ ...paso, sangria: paso.sangria + 2 });
      const con = propiedades.find(l => l.sangria === paso?.sangria + 2 && /^with:\s*(?:#.*)?$/.test(l.contenido));
      const posicion = propiedades.indexOf(con);
      let credenciales = false;
      if (con) {
        for (const hija of propiedades.slice(posicion + 1)) {
          if (hija.sangria <= con.sangria) break;
          if (hija.sangria === con.sangria + 2 && /^persist-credentials:\s*false\s*(?:#.*)?$/.test(hija.contenido)) credenciales = true;
        }
      }
      if (!credenciales) error(numero, 'actions/checkout debe declarar persist-credentials: false en su bloque with:');
    }
  }
  assert.equal(errores.length, 0, `Incumplimientos de seguridad:\n${errores.join('\n')}`);
});
