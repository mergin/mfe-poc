import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { argv } from 'node:process';
import { fileURLToPath } from 'node:url';
import { createClient } from '@hey-api/openapi-ts';
import { format, resolveConfig } from 'prettier';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = join(root, 'shared', 'models', 'generated');
const check = argv[2] === '--check';
if (argv.length > 3 || (argv.length === 3 && !check)) {
  throw new Error('Usage: node scripts/api-types.mjs [--check]');
}

const temporary = await mkdtemp(join(tmpdir(), 'mfe-api-types-'));
try {
  await createClient({
    input: join(root, 'openapi.yaml'),
    output: { path: temporary, clean: false },
    plugins: [
      '@hey-api/typescript',
      {
        name: 'zod',
        requests: false,
        $resolvers: {
          object(ctx) {
            const { $, schema, symbols } = ctx;
            const additionalType = schema.additionalProperties?.type;
            if (additionalType === undefined || additionalType === 'unknown') {
              const shape = ctx.nodes.shape(ctx);
              ctx.nodes.base = () => $(symbols.z).attr('looseObject').call(shape);
            } else if (additionalType === 'never') {
              const shape = ctx.nodes.shape(ctx);
              ctx.nodes.base = () => $(symbols.z).attr('strictObject').call(shape);
            }
          },
        },
      },
    ],
  });

  const entries = await readdir(temporary, { withFileTypes: true });
  if (
    entries.length === 0 ||
    entries.some(entry => !entry.isFile() || !entry.name.endsWith('.ts'))
  ) {
    throw new Error('The OpenAPI generator produced unexpected output.');
  }
  const names = entries.map(entry => entry.name).sort();
  if (check) {
    const existing = (await readdir(output)).sort();
    if (JSON.stringify(existing) !== JSON.stringify(names)) {
      throw new Error('Generated API files are out of date. Run npm run generate:api-types.');
    }
  } else {
    await mkdir(output, { recursive: true });
    const unexpected = (await readdir(output)).filter(name => !names.includes(name));
    if (unexpected.length > 0) {
      throw new Error(
        `Unexpected files in generated API directory: ${unexpected.join(', ')}. Review them before regenerating.`,
      );
    }
  }

  for (const name of names) {
    const destination = join(output, name);
    const source = await readFile(join(temporary, name), 'utf8');
    const options = await resolveConfig(destination);
    const generated = await format(source, { ...options, filepath: destination });
    if (check) {
      const current = await readFile(destination, 'utf8');
      if (current.replace(/\r\n/g, '\n') !== generated.replace(/\r\n/g, '\n')) {
        throw new Error('Generated API types are out of date. Run npm run generate:api-types.');
      }
    } else {
      await writeFile(destination, generated);
    }
  }
  console.log(check ? 'Generated API types are up to date.' : 'Generated API types.');
} finally {
  await rm(temporary, { recursive: true, force: true });
}
