import { cp, mkdir, readdir, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const output = new URL('../../artifacts/docx-scan/', import.meta.url);
const source = new URL('../../fixtures/docx/', import.meta.url);
const backend = new URL('../../../KLTN-BE/src/test/resources/docx-marker/', import.meta.url);
for (const file of (await readdir(output)).filter(n => n.endsWith('.docx'))) {
  const name = file.slice(0, -5);
  let original = new URL(file, source);
  try { await access(original); } catch {
    original = new URL('source/' + file, source);
    try { await access(original); } catch { continue; } // Browser-generated outputs are not source fixtures.
  }
  await access(new URL(name + '.fields.json', output));
  const destination = new URL(name + '/', backend);
  await mkdir(destination, { recursive: true });
  await cp(original, new URL('original.docx', destination));
  await cp(new URL(file, output), new URL('compiled.docx', destination));
  await cp(new URL(name + '.fields.json', output), new URL('fields.json', destination));
  console.log(`Exported contract fixture: ${fileURLToPath(destination)}`);
}
