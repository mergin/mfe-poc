import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { parse } from 'yaml';
import { expect, test, type Page } from '@playwright/test';
import { accountsDb, customersDb } from '@mocks/db';

const apiBase = 'https://api-gateway.example.com/v1';
const document: unknown = parse(readFileSync(resolve('openapi.yaml'), 'utf8'));

if (
  typeof document !== 'object' ||
  document === null ||
  !('openapi' in document) ||
  typeof document.openapi !== 'string' ||
  !document.openapi.startsWith('3.0.') ||
  !('servers' in document)
) {
  throw new Error('Expected the OpenAPI 3.0 contract to declare the mock API base URL.');
}
const servers: unknown = document.servers;
if (
  !Array.isArray(servers) ||
  !servers.some(
    (server: unknown) =>
      typeof server === 'object' && server !== null && 'url' in server && server.url === apiBase,
  )
) {
  throw new Error('The OpenAPI server URL does not match the mock API base URL.');
}

const ajv = new Ajv({ allErrors: true, strict: true });
for (const keyword of ['openapi', 'info', 'servers', 'paths', 'components', 'example']) {
  ajv.addKeyword(keyword);
}
addFormats(ajv);
ajv.addSchema(document, 'contract');

function responseValidator(path: string, status: number) {
  const escapedPath = path.replace(/~/g, '~0').replace(/\//g, '~1');
  return ajv.compile({
    $ref: `contract#/paths/${escapedPath}/get/responses/${status}/content/application~1json/schema`,
  });
}

async function fetchResponse(page: Page, path: string) {
  return page.evaluate(async url => {
    const response = await fetch(url);
    return {
      status: response.status,
      contentType: response.headers.get('content-type'),
      body: (await response.json()) as unknown,
    };
  }, `${apiBase}${path}`);
}

for (const resource of [
  {
    name: 'customers',
    records: customersDb,
    malformed: { ...customersDb[0], email: 'not-an-email' },
  },
  {
    name: 'accounts',
    records: accountsDb,
    malformed: { ...accountsDb[0], balance: 'not-a-number' },
  },
]) {
  const listPath = `/${resource.name}`;
  const detailPath = `${listPath}/{id}`;
  const listSchema = responseValidator(listPath, 200);
  const detailSchema = responseValidator(detailPath, 200);
  const notFoundSchema = responseValidator(detailPath, 404);

  test(`${resource.name} mock responses match their OpenAPI schemas`, async ({ page }) => {
    // ARRANGE
    await page.route(`${apiBase}/**`, route => route.abort());
    await page.goto('/customers');
    await expect(page.locator('tbody tr').first()).toBeVisible();

    // ACT
    const list = await fetchResponse(page, listPath);
    const detail = await fetchResponse(page, `${listPath}/${resource.records[0].id}`);
    const notFound = await fetchResponse(page, `${listPath}/missing-record`);

    // ASSERT
    expect(list.status).toBe(200);
    expect(list.contentType).toContain('application/json');
    expect(listSchema(list.body), ajv.errorsText(listSchema.errors)).toBe(true);
    expect(list.body).toEqual(resource.records);
    expect(detail.status).toBe(200);
    expect(detail.contentType).toContain('application/json');
    expect(detailSchema(detail.body), ajv.errorsText(detailSchema.errors)).toBe(true);
    expect(detail.body).toEqual(resource.records[0]);
    expect(notFound.status).toBe(404);
    expect(notFound.contentType).toContain('application/json');
    expect(notFoundSchema(notFound.body), ajv.errorsText(notFoundSchema.errors)).toBe(true);
  });

  test(`${resource.name} schemas accept empty lists and reject malformed records`, () => {
    // ARRANGE
    const malformedList = [resource.records[0], resource.malformed];

    // ACT / ASSERT
    expect(listSchema([])).toBe(true);
    expect(listSchema(malformedList)).toBe(false);
    expect(detailSchema(resource.malformed)).toBe(false);
    expect(notFoundSchema({})).toBe(false);
  });
}
