import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type TestInfo } from '@playwright/test';

async function scanAccessibility(page: Page, testInfo: TestInfo, name = 'axe-results') {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();

  await testInfo.attach(name, {
    body: JSON.stringify(results, null, 2),
    contentType: 'application/json',
  });

  return results;
}

function expectNoViolations(results: Awaited<ReturnType<typeof scanAccessibility>>, route: string) {
  expect(results.violations, `axe violations on ${route}`).toEqual([]);
}

for (const route of [
  { path: '/customers', heading: 'Customers', table: true },
  { path: '/customers/c-001', heading: 'Alice Martínez', table: false },
  { path: '/accounts', heading: 'Accounts', table: true },
  { path: '/accounts/a-001', heading: 'Account number ES12-0049-0001', table: false },
]) {
  test(`scans the loaded ${route.path} page for accessibility violations`, async ({
    page,
  }, testInfo) => {
    await page.goto(route.path);
    await expect(page.getByRole('heading', { name: route.heading })).toBeVisible();
    if (route.table) {
      await expect(page.locator('tbody tr').first()).toBeVisible();
    }

    const results = await scanAccessibility(page, testInfo);
    expectNoViolations(results, route.path);
  });
}

for (const route of [
  { url: 'http://localhost:4201/customers', heading: 'Customers', table: true },
  { url: 'http://localhost:4201/customers/c-001', heading: 'Alice Martínez', table: false },
  { url: 'http://localhost:4202/accounts', heading: 'Accounts', table: true },
  {
    url: 'http://localhost:4202/accounts/a-001',
    heading: 'Account number ES12-0049-0001',
    table: false,
  },
]) {
  test(`scans the standalone ${route.url} page`, async ({ page }, testInfo) => {
    await page.goto(route.url);
    await expect(page.getByRole('heading', { name: route.heading })).toBeVisible();
    if (route.table) {
      await expect(page.locator('tbody tr').first()).toBeVisible();
    }

    expectNoViolations(await scanAccessibility(page, testInfo), route.url);
  });
}

for (const route of [
  { path: '/customers', loading: 'Loading customers…', error: 'Failed to load customers.' },
  { path: '/customers/c-001', loading: 'Loading customer…', error: 'Failed to load customer.' },
  { path: '/accounts', loading: 'Loading accounts…', error: 'Failed to load accounts.' },
  { path: '/accounts/a-001', loading: 'Loading account…', error: 'Failed to load account.' },
]) {
  for (const deployment of [
    { name: 'shell', origin: '' },
    {
      name: 'standalone',
      origin: route.path.startsWith('/customers')
        ? 'http://localhost:4201'
        : 'http://localhost:4202',
    },
  ]) {
    test(`scans ${deployment.name} loading and error states on ${route.path}`, async ({
      page,
    }, testInfo) => {
      await page.addInitScript(path => {
        const originalFetch = window.fetch.bind(window);
        window.fetch = async (...args) => {
          const request = args[0];
          const url = new URL(
            request instanceof Request ? request.url : String(request),
            location.href,
          );
          if (url.hostname === 'api-gateway.example.com' && url.pathname === `/v1${path}`) {
            await new Promise<void>(resolve => {
              window.addEventListener('release-api-error', () => resolve(), { once: true });
              Reflect.set(window, 'apiRequestWaiting', true);
            });
            return new Response('{"message":"Server error"}', {
              status: 500,
              headers: { 'Content-Type': 'application/json' },
            });
          }
          return originalFetch(...args);
        };
      }, route.path);

      await page.goto(`${deployment.origin}${route.path}`);
      await page.waitForFunction(() => Reflect.get(window, 'apiRequestWaiting') === true);
      await expect(page.getByRole('status')).toContainText(route.loading);
      await expect(page.getByRole('status')).toHaveAttribute('aria-live', 'polite');
      expectNoViolations(
        await scanAccessibility(page, testInfo, 'axe-loading'),
        `${deployment.name} ${route.path} loading`,
      );

      await page.evaluate(() => window.dispatchEvent(new Event('release-api-error')));
      await expect(page.getByRole('alert')).toContainText(route.error);
      expectNoViolations(
        await scanAccessibility(page, testInfo, 'axe-error'),
        `${deployment.name} ${route.path} error`,
      );
    });
  }
}

test('scans the whole page and reports injected accessibility violations', async ({
  page,
}, testInfo) => {
  await page.goto('/customers');
  await expect(page.locator('tbody tr').first()).toBeVisible();
  await page.evaluate(() => {
    const image = document.createElement('img');
    image.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
    document.body.append(image);
  });

  const results = await scanAccessibility(page, testInfo);

  expect(results.violations).toEqual(
    expect.arrayContaining([expect.objectContaining({ id: 'image-alt', impact: 'critical' })]),
  );
});
