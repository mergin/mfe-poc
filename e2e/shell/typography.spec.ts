import { expect, test } from '@playwright/test';

for (const deployment of [
  {
    name: 'shell',
    origin: 'http://localhost:4200',
    routes: [
      { path: '/customers', heading: 'Customers', table: true },
      { path: '/customers/c-001', heading: 'Alice Martínez', table: false },
      { path: '/accounts', heading: 'Accounts', table: true },
      { path: '/accounts/a-001', heading: 'Account number ES12-0049-0001', table: false },
    ],
  },
  {
    name: 'standalone customers',
    origin: 'http://localhost:4201',
    routes: [
      { path: '/customers', heading: 'Customers', table: true },
      { path: '/customers/c-001', heading: 'Alice Martínez', table: false },
    ],
  },
  {
    name: 'standalone accounts',
    origin: 'http://localhost:4202',
    routes: [
      { path: '/accounts', heading: 'Accounts', table: true },
      { path: '/accounts/a-001', heading: 'Account number ES12-0049-0001', table: false },
    ],
  },
]) {
  test(`loads and applies Roboto throughout ${deployment.name}`, async ({ page }) => {
    const fontResponses: { url: string; ok: boolean }[] = [];
    page.on('response', response => {
      if (response.request().resourceType() === 'font') {
        fontResponses.push({ url: response.url(), ok: response.ok() });
      }
    });

    for (const route of deployment.routes) {
      await page.goto(`${deployment.origin}${route.path}`);
      await expect(page.getByRole('heading', { name: route.heading })).toBeVisible();
      if (route.table) {
        await expect(page.locator('tbody tr').first()).toBeVisible();
      }

      const typography = await page.evaluate(async () => {
        const fonts = await document.fonts.load('400 16px "Roboto Variable"', 'Alice Martínez 123');
        const otherFonts = Array.from(document.querySelectorAll<HTMLElement>('body *'))
          .filter(element => {
            const style = getComputedStyle(element);
            return (
              element.tagName !== 'SCRIPT' &&
              element.tagName !== 'STYLE' &&
              element.getClientRects().length > 0 &&
              style.visibility === 'visible' &&
              Array.from(element.childNodes).some(
                node => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
              ) &&
              style.fontFamily.replace(/['"]/g, '') !== 'Roboto Variable'
            );
          })
          .map(element => `${element.tagName}: ${getComputedStyle(element).fontFamily}`);

        return {
          loadedFaces: fonts.filter(
            font => font.family === 'Roboto Variable' && font.status === 'loaded',
          ).length,
          otherFonts,
        };
      });

      expect(typography.loadedFaces).toBeGreaterThan(0);
      expect(typography.otherFonts).toEqual([]);
      for (const balance of await page.locator('.balance').all()) {
        await expect(balance).toHaveCSS('font-variant-numeric', 'tabular-nums');
      }
    }

    expect(fontResponses.length).toBeGreaterThan(0);
    expect(
      fontResponses.every(
        response => response.ok && new URL(response.url).origin === deployment.origin,
      ),
    ).toBe(true);
  });
}
