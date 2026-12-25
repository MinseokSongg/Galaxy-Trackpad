import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32, createZipBytes } from './zipBuilder';

test('crc32 matches standard IEEE 802.3 check value for 123456789', () => {
  const bytes = new TextEncoder().encode('123456789');
  assert.equal(crc32(bytes), 0xcbf43926);
});

test('createZipBytes writes valid PKZIP signatures and passes unzip -t integrity check', () => {
  const zipBytes = createZipBytes([
    { path: 'demo/README.md', content: '# 안녕하세요 BookPen\n' },
    { path: 'demo/src/Main.kt', content: 'fun main() { println("ok") }\n' },
  ]);

  const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
  // Local file header signature PK\x03\x04
  assert.equal(view.getUint32(0, true), 0x04034b50);
  // EOCD signature PK\x05\x06 at tail
  assert.equal(view.getUint32(zipBytes.byteLength - 22, true), 0x06054b50);
  // Entry count == 2
  assert.equal(view.getUint16(zipBytes.byteLength - 12, true), 2);

  // Verify against system unzip if available
  const tmpPath = join(tmpdir(), `bookpen_zip_test_${Date.now()}.zip`);
  writeFileSync(tmpPath, zipBytes);
  try {
    const out = execFileSync('unzip', ['-t', tmpPath], { encoding: 'utf8' });
    assert.match(out, /No errors detected/i);
    assert.match(out, /demo\/README\.md/);
    assert.match(out, /demo\/src\/Main\.kt/);
  } finally {
    unlinkSync(tmpPath);
  }
});
