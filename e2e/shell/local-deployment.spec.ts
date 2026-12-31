import { createHash } from 'node:crypto';
import {
  appendFile,
  cp,
  mkdtemp,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import express from 'express';
import { expect, test } from '@playwright/test';

async function digestDirectory(directory: string): Promise<string> {
  const hash = createHash('sha256');

  async function visit(path: string, relative: string): Promise<void> {
    const entries = await readdir(path, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const relativePath = join(relative, entry.name);
      const fullPath = join(path, entry.name);
      if (entry.isDirectory()) {
        await visit(fullPath, relativePath);
      } else if (entry.isFile()) {
        hash.update(relativePath);
        hash.update(await readFile(fullPath));
      } else {
        throw new Error(`Unexpected artifact entry: ${fullPath}`);
      }
    }
  }

  await visit(directory, '');
  return hash.digest('hex');
}

test('promotes and rolls back an independently versioned remote', async ({ page }) => {
  test.setTimeout(90_000);

  // ARRANGE
  const artifacts = await mkdtemp(join(tmpdir(), 'mfe-local-release-'));
  const shell = join(artifacts, 'shell');
  const customersV1 = join(artifacts, 'customers-v1');
  const customersV2 = join(artifacts, 'customers-v2');
  const accounts = join(artifacts, 'accounts');
  let server: ReturnType<ReturnType<typeof express>['listen']> | undefined;

  try {
    await Promise.all([
      cp(resolve('dist/shell/browser'), shell, { recursive: true }),
      cp(resolve('dist/mfe-customers/browser'), customersV1, { recursive: true }),
      cp(resolve('dist/mfe-customers/browser'), customersV2, { recursive: true }),
      cp(resolve('dist/mfe-accounts/browser'), accounts, { recursive: true }),
    ]);
    const entry: unknown = JSON.parse(
      await readFile(join(customersV2, 'remoteEntry.json'), 'utf8'),
    );
    if (
      typeof entry !== 'object' ||
      entry === null ||
      !('exposes' in entry) ||
      !Array.isArray(entry.exposes)
    ) {
      throw new Error('Customers remote entry has no exposes array.');
    }
    const routes: unknown = entry.exposes.find(
      (exposure: unknown) =>
        typeof exposure === 'object' &&
        exposure !== null &&
        'key' in exposure &&
        exposure.key === './Routes',
    );
    if (
      typeof routes !== 'object' ||
      routes === null ||
      !('outFileName' in routes) ||
      typeof routes.outFileName !== 'string' ||
      !/^Routes(?:-[A-Za-z0-9]+)?\.js$/.test(routes.outFileName)
    ) {
      throw new Error('Customers remote entry does not expose the expected routes bundle.');
    }
    const originalRoutesFile = routes.outFileName;
    const updatedRoutesFile = 'Routes-local-v2.js';
    const marker = 'local-compatible-release-v2';
    await rename(join(customersV2, originalRoutesFile), join(customersV2, updatedRoutesFile));
    await appendFile(join(customersV2, updatedRoutesFile), `\n// ${marker}\n`);
    routes.outFileName = updatedRoutesFile;
    await writeFile(join(customersV2, 'remoteEntry.json'), JSON.stringify(entry, null, 2));
    const originalShell = await digestDirectory(shell);
    const originalAccounts = await digestDirectory(accounts);

    let version = 'v1';
    const app = express();
    app.get('/federation.manifest.json', (request, response) => {
      const origin = `${request.protocol}://${request.get('host')}`;
      response.set('Cache-Control', 'no-cache').json({
        'mfe-customers': `${origin}/remotes/customers/${version}/remoteEntry.json`,
        'mfe-accounts': `${origin}/remotes/accounts/v1/remoteEntry.json`,
      });
    });
    const immutable = { immutable: true, maxAge: '1y' };
    app.get('/remotes/customers/unavailable/remoteEntry.json', (_request, response) => {
      response.sendStatus(503);
    });
    app.use('/remotes/customers/v1', express.static(customersV1, immutable));
    app.use('/remotes/customers/v2', express.static(customersV2, immutable));
    app.use('/remotes/accounts/v1', express.static(accounts, immutable));
    app.use(express.static(shell, { maxAge: 0 }));
    app.use((request, response) => {
      if (request.method === 'GET' && request.headers.accept?.includes('text/html')) {
        response.sendFile(join(shell, 'index.html'));
      } else {
        response.sendStatus(404);
      }
    });
    const activeServer = await new Promise<ReturnType<ReturnType<typeof express>['listen']>>(
      (resolveServer, reject) => {
        const listening = app.listen(0, '127.0.0.1', () => resolveServer(listening));
        listening.once('error', reject);
      },
    );
    server = activeServer;
    const address = activeServer.address();
    if (!address || typeof address === 'string') {
      throw new Error('Local deployment server did not bind to a TCP port.');
    }
    const origin = `http://127.0.0.1:${address.port}`;

    async function verifyRelease(
      expectedVersion: string,
      expectedRoutesFile: string,
      hasMarker: boolean,
    ): Promise<void> {
      const routesResponse = page.waitForResponse(
        response =>
          response.url() ===
            `${origin}/remotes/customers/${expectedVersion}/${expectedRoutesFile}` &&
          response.status() === 200,
      );
      await page.goto(`${origin}/customers`);
      await expect(page.getByRole('heading', { name: 'Customers', exact: true })).toBeVisible();
      await expect(page.locator('tbody tr')).toHaveCount(5);
      expect((await (await routesResponse).text()).includes(marker)).toBe(hasMarker);
      await page.getByRole('navigation').getByRole('link', { name: 'Accounts' }).click();
      await expect(page.getByRole('heading', { name: 'Accounts', exact: true })).toBeVisible();
      await expect(page.locator('tbody tr').first()).toBeVisible();
    }

    // ACT — baseline, independently promote the compatible remote, then roll back.
    await verifyRelease('v1', originalRoutesFile, false);
    version = 'v2';
    await verifyRelease('v2', updatedRoutesFile, true);

    const staleEntry = await page.request.get(`${origin}/remotes/customers/v1/remoteEntry.json`);
    expect(staleEntry.status()).toBe(200);
    expect(staleEntry.headers()['cache-control']).toContain('immutable');

    for (const failure of ['missing', 'unavailable']) {
      version = failure;
      await page.goto(`${origin}/accounts`);
      await expect(page.getByRole('heading', { name: 'Accounts', exact: true })).toBeVisible();
      await page.getByRole('navigation').getByRole('link', { name: 'Customers' }).click();
      await expect(page.getByRole('heading', { name: 'Customers unavailable' })).toBeVisible();
      version = 'v1';
      await page.getByRole('button', { name: 'Try again' }).click();
      await expect(page.getByRole('heading', { name: 'Customers', exact: true })).toBeVisible();
      await expect(page.locator('tbody tr')).toHaveCount(5);
    }

    version = 'v1';
    await verifyRelease('v1', originalRoutesFile, false);

    // ASSERT
    expect(await digestDirectory(shell)).toBe(originalShell);
    expect(await digestDirectory(accounts)).toBe(originalAccounts);
  } finally {
    const closingServer = server;
    try {
      if (closingServer) {
        await new Promise<void>((resolveClose, reject) =>
          closingServer.close(error => (error ? reject(error) : resolveClose())),
        );
      }
    } finally {
      await rm(artifacts, { recursive: true, force: true });
    }
  }
});
