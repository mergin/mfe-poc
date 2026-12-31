import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { execPath } from 'node:process';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

it('detects an OpenAPI change and accepts regenerated types', async () => {
  // ARRANGE
  const cache = join(root, 'node_modules', '.cache');
  await mkdir(cache, { recursive: true });
  const fixture = await mkdtemp(join(cache, 'api-types-test-'));

  try {
    await mkdir(join(fixture, 'scripts'), { recursive: true });
    await cp(join(root, 'scripts', 'api-types.mjs'), join(fixture, 'scripts', 'api-types.mjs'));
    await cp(join(root, 'openapi.yaml'), join(fixture, 'openapi.yaml'));
    await cp(
      join(root, 'shared', 'models', 'generated'),
      join(fixture, 'shared', 'models', 'generated'),
      {
        recursive: true,
      },
    );
    const typesPath = join(fixture, 'shared', 'models', 'generated', 'types.gen.ts');
    const originalTypes = await readFile(typesPath, 'utf8');
    await writeFile(typesPath, originalTypes.replace(/\r?\n/g, '\r\n'));
    const run = (check: boolean) =>
      spawnSync(
        execPath,
        [join(fixture, 'scripts', 'api-types.mjs'), ...(check ? ['--check'] : [])],
        {
          cwd: fixture,
          encoding: 'utf8',
        },
      );
    const initial = run(true);
    expect(initial.status, initial.stderr).toBe(0);

    // ACT
    const schemaPath = join(fixture, 'openapi.yaml');
    const schema = await readFile(schemaPath, 'utf8');
    const changed = schema
      .replace('enum: [active, inactive]', 'enum: [active, inactive, pending]')
      .replace('additionalProperties: true', 'additionalProperties: false');
    expect(changed).not.toBe(schema);
    await writeFile(schemaPath, changed);
    const stale = run(true);
    const regenerated = run(false);
    const fresh = run(true);
    const types = await readFile(typesPath, 'utf8');
    const validators = await readFile(
      join(fixture, 'shared', 'models', 'generated', 'zod.gen.ts'),
      'utf8',
    );

    // ASSERT
    expect(stale.status).not.toBe(0);
    expect(stale.stderr).toContain('Generated API types are out of date');
    expect(regenerated.status, regenerated.stderr).toBe(0);
    expect(fresh.status, fresh.stderr).toBe(0);
    expect(types).toContain("'pending'");
    expect(validators).toContain("z.enum(['active', 'inactive', 'pending'])");
    expect(validators).toContain('export const zCustomer = z.strictObject');
    expect(validators).toContain('export const zAccount = z.looseObject');
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
}, 30_000);
