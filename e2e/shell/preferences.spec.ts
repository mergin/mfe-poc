import { expect, test } from '@playwright/test';

for (const route of [
  { path: '/customers', heading: 'Customers', table: true },
  { path: '/customers/c-001', heading: 'Alice Martínez', table: false },
  { path: '/accounts', heading: 'Accounts', table: true },
  { path: '/accounts/a-001', heading: 'Account number ES12-0049-0001', table: false },
]) {
  test(`reflows ${route.path} at 320px with WCAG text spacing`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(route.path);
    await expect(page.getByRole('heading', { name: route.heading })).toBeVisible();
    if (route.table) {
      await expect(page.locator('tbody tr').first()).toBeVisible();
    }
    await page.addStyleTag({
      content: `
        * {
          line-height: 1.5 !important;
          letter-spacing: 0.12em !important;
          word-spacing: 0.16em !important;
        }
        p { margin-bottom: 2em !important; }
      `,
    });

    const overflow = await page.evaluate(() => {
      const main = document.querySelector<HTMLElement>('main');
      const container = document.querySelector<HTMLElement>('.mfe-container');
      if (!main || !container) {
        throw new Error('Expected main landmark and remote content');
      }

      return {
        page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        main: main.scrollWidth - main.clientWidth,
        content: container.scrollWidth - container.clientWidth,
        detailFields: Array.from(container.querySelectorAll<HTMLElement>('dt, dd'))
          .filter(element => element.scrollWidth > element.clientWidth + 1)
          .map(element => element.textContent?.trim()),
      };
    });

    expect(overflow.page).toBeLessThanOrEqual(1);
    expect(overflow.main).toBeLessThanOrEqual(1);
    expect(overflow.content).toBeLessThanOrEqual(1);
    expect(overflow.detailFields).toEqual([]);
  });
}

test('preserves keyboard focus and disables navigation motion in forced colors', async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await page.goto('/customers');
  await expect(page.getByRole('heading', { name: 'Customers' })).toBeVisible();

  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
  await page.keyboard.press('Tab');
  const customers = page.getByRole('navigation').getByRole('link', { name: 'Customers' });
  const accounts = page.getByRole('navigation').getByRole('link', { name: 'Accounts' });
  await expect(customers).toBeFocused();
  await expect(customers).toHaveCSS('transition-duration', '0s');
  await expect(customers).not.toHaveCSS('outline-style', 'none');
  await expect(customers).toHaveCSS('font-weight', '700');
  await expect(accounts).toHaveCSS('font-weight', '500');
});
