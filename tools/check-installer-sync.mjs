import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

// Updated only when copying the reviewed canonical OMG installer. An optional
// --stdin input checks exact cross-repository parity during synchronization.
const digestManifest = JSON.parse(
  await readFile(new URL('./installer-digest.json', import.meta.url), 'utf8')
);
const expected = digestManifest['install.sh'];
if (typeof expected !== 'string' || !/^[0-9a-f]{64}$/u.test(expected)) {
  throw new Error('tools/installer-digest.json must define a 64-char hex sha256 for install.sh');
}
const installed = await readFile(new URL('../site/static/install.sh', import.meta.url));
if (createHash('sha256').update(installed).digest('hex') !== expected) {
  throw new Error(
    'Website installer differs from the reviewed canonical snapshot; synchronize it and update this digest together.'
  );
}
if (process.argv.length > 2) {
  if (process.argv.length !== 3 || process.argv[2] !== '--stdin')
    throw new Error('Usage: node tools/check-installer-sync.mjs [--stdin]');
  const chunks = [];
  let bytes = 0;
  for await (const chunk of process.stdin) {
    bytes += chunk.length;
    if (bytes > installed.length) throw new Error('Canonical installer exceeds snapshot size');
    chunks.push(chunk);
  }
  const canonical = Buffer.concat(chunks);
  if (!installed.equals(canonical))
    throw new Error('Website installer differs from the OMG canonical source');
}
console.log('Reviewed installer snapshot verified');
