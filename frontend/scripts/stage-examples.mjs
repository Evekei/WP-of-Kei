import { cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, dirname, join } from 'node:path';

const frontend = fileURLToPath(new URL('../', import.meta.url));
const examples = resolve(frontend, '../examples_test');
const output = process.argv[2] || join(frontend, 'public', 'experiences');
if (!process.argv[2]) await rm(output, { recursive: true, force: true });

const projects = [
  ['Subway game', 'subway', ['index.html', 'styles', 'src']],
  ['spacexpress', 'spacexpress', ['index.html', 'previews/campaign-chapter2.png']],
];

for (const [source, slug, files] of projects) {
  for (const file of files) {
    const target = join(output, slug, file);
    await mkdir(dirname(target), { recursive: true });
    await cp(join(examples, source, file), target, { recursive: true });
  }
}

await cp(join(frontend, 'samples'), output, { recursive: true });
