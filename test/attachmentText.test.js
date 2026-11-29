import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'zlib';
import { extractText, needsTextExtraction } from '../server/attachmentText.js';

// ZIP mínimo (deflate) para simular documentos OOXML
function zip(files) {
  const locals = []; const central = []; let off = 0;
  for (const [name, content] of Object.entries(files)) {
    const n = Buffer.from(name); const raw = Buffer.from(content); const data = zlib.deflateRawSync(raw);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(8, 8);
    lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(n.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(8, 10);
    ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(n.length, 28); ch.writeUInt32LE(off, 42);
    locals.push(lh, n, data); central.push(ch, n); off += 30 + n.length + data.length;
  }
  const cd = Buffer.concat(central); const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(central.length / 2, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...locals, cd, end]);
}

test('detecta los formatos que necesitan conversión', () => {
  assert.ok(needsTextExtraction('a.DOCX'));
  assert.ok(needsTextExtraction('a.pdf'));
  assert.ok(!needsTextExtraction('a.png'));
});

test('extrae texto de Word', () => {
  const buf = zip({ 'word/document.xml': '<w:p><w:t>Hola &amp; adiós</w:t></w:p><w:p><w:t>Dos</w:t></w:p>' });
  assert.equal(extractText('x.docx', buf), 'Hola & adiós\nDos');
});

test('extrae celdas de Excel con cadenas compartidas', () => {
  const buf = zip({
    'xl/sharedStrings.xml': '<sst><si><t>Nombre</t></si></sst>',
    'xl/worksheets/sheet1.xml': '<row><c t="s"><v>0</v></c><c><v>42</v></c></row>'
  });
  assert.match(extractText('x.xlsx', buf), /Nombre\t42/);
});

test('extrae texto de un PDF con stream comprimido', () => {
  const c = zlib.deflateSync(Buffer.from('BT (Hola PDF desde BlueChat) Tj ET'));
  const buf = Buffer.concat([Buffer.from(`%PDF-1.4\n<< /Length ${c.length} /Filter /FlateDecode >>\nstream\n`), c, Buffer.from('\nendstream\n')]);
  assert.equal(extractText('x.pdf', buf), 'Hola PDF desde BlueChat');
});

test('un archivo corrupto no rompe nada', () => {
  assert.equal(extractText('x.docx', Buffer.from('basura')), '');
});
