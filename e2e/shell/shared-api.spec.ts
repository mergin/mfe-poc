import { expect, test } from '@playwright/test';

test('shares the root API token with hosted and standalone remotes', async ({ page }) => {
  for (const route of [
    { url: 'http://localhost:4200/customers', selector: 'app-customer-list' },
    { url: 'http://localhost:4200/accounts', selector: 'app-account-list' },
    { url: 'http://localhost:4201/customers', selector: 'app-customer-list' },
    { url: 'http://localhost:4202/accounts', selector: 'app-account-list' },
  ]) {
    await page.goto(route.url);
    await expect(page.locator('tbody tr').first()).toBeVisible();

    const values = await page.evaluate(async selector => {
      const runtime = window as typeof window & {
        importShim?: (specifier: string) => Promise<{ API_BASE_URL: object }>;
        ng?: {
          getInjector: (element: Element) => { get: (token: object, fallback: null) => unknown };
        };
      };
      const root = document.querySelector('app-root');
      const remote = document.querySelector(selector);
      if (!runtime.importShim || !runtime.ng || !root || !remote) {
        throw new Error(
          'Expected the federation shim, Angular debug API, and rendered components.',
        );
      }
      const { API_BASE_URL } = await runtime.importShim('@shared/api');
      return [
        runtime.ng.getInjector(root).get(API_BASE_URL, null),
        runtime.ng.getInjector(remote).get(API_BASE_URL, null),
      ];
    }, route.selector);

    expect(values).toEqual([
      'https://api-gateway.example.com/v1',
      'https://api-gateway.example.com/v1',
    ]);
  }
});
