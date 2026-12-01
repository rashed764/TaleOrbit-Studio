import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ZipArchiveError,
  createZipArchive,
  readZipArchive,
  validateArchivePath,
} from './zipArchive';

test('ZIP writer/reader round-trips stored and deflated files', () => {
  const archive = createZipArchive([
    { path: 'project_notes/hello.txt', data: 'hello prepared project' },
    { path: 'assets/props/PROP-01.glb', data: Buffer.from([0x67, 0x6c, 0x54, 0x46, 0x01, 0x02]) },
    { path: 'research/fact_map.md', data: '# Facts\n\nA repeated line.\n'.repeat(100), compress: true },
  ]);
  const entries = readZipArchive(archive);
  assert.equal(entries.length, 3);
  assert.equal(entries[0].path, 'project_notes/hello.txt');
  assert.equal(entries[0].data.toString('utf8'), 'hello prepared project');
  assert.deepEqual(Array.from(entries[1].data), [0x67, 0x6c, 0x54, 0x46, 0x01, 0x02]);
  assert.match(entries[2].data.toString('utf8'), /repeated line/);
  assert.equal(entries[2].path, 'research/fact_map.md');
});

test('ZIP reader rejects traversal, absolute and drive-letter paths', () => {
  for (const unsafePath of ['../escape.txt', 'assets/../../escape.txt', '/etc/passwd', 'C:/Windows/win.ini', '\\\\server\\share\\x.txt']) {
    assert.throws(() => validateArchivePath(unsafePath));
    const archive = createZipArchive([{ path: unsafePath, data: 'blocked' }]);
    assert.throws(
      () => readZipArchive(archive),
      (error: unknown) => error instanceof ZipArchiveError,
      unsafePath,
    );
  }
});

test('ZIP reader rejects malformed and truncated archives safely', () => {
  assert.throws(() => readZipArchive(Buffer.from('not a zip file')), ZipArchiveError);
  const archive = createZipArchive([{ path: 'a.txt', data: 'hello world' }]);
  assert.throws(() => readZipArchive(archive.subarray(0, archive.length - 12)), ZipArchiveError);
});

test('ZIP writer refuses duplicate names and unsafe empty entries', () => {
  assert.throws(() => createZipArchive([
    { path: 'a.txt', data: 'one' },
    { path: 'a.txt', data: 'two' },
  ]));
  assert.throws(() => createZipArchive([{ path: '', data: 'x' }]));
});
