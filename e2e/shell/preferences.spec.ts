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
        clippedText: Array.from(
          container.querySelectorAll<HTMLElement>('h1, dt, dd, .table-scroll-hint'),
        )
          .filter(
            element =>
              element.scrollWidth > element.clientWidth + 1 ||
              element.scrollHeight > element.clientHeight + 1,
          )
          .map(element => element.textContent?.trim()),
        overlappingFields: Array.from(container.querySelectorAll<HTMLElement>('dt, dd')).some(
          (field, index, fields) => {
            const rect = field.getBoundingClientRect();
            return fields.slice(index + 1).some(other => {
              const next = other.getBoundingClientRect();
              return (
                rect.left < next.right - 1 &&
                rect.right > next.left + 1 &&
                rect.top < next.bottom - 1 &&
                rect.bottom > next.top + 1
              );
            });
          },
        ),
      };
    });

    expect(overflow.page).toBeLessThanOrEqual(1);
    expect(overflow.main).toBeLessThanOrEqual(1);
    expect(overflow.content).toBeLessThanOrEqual(1);
    expect(overflow.clippedText).toEqual([]);
    expect(overflow.overlappingFields).toBe(false);
  });
}

for (const feature of [
  { path: 'customers', label: 'Customers', region: 'Customer list' },
  { path: 'accounts', label: 'Accounts', region: 'Account list' },
]) {
  test(`preserves ${feature.path} keyboard focus in forced colors and reduced motion`, async ({
    page,
  }) => {
    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
    await page.goto('/customers');
    await expect(page.locator('tbody tr').first()).toBeVisible();
    expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(
      true,
    );

    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to main content' });
    await expect(skip).toBeFocused();
    await expect(skip).not.toHaveCSS('outline-style', 'none');
    await page.keyboard.press('Tab');
    const customers = page.getByRole('navigation').getByRole('link', { name: 'Customers' });
    const accounts = page.getByRole('navigation').getByRole('link', { name: 'Accounts' });
    await expect(customers).toBeFocused();
    await expect(customers).toHaveCSS('transition-duration', '0s');
    await expect(customers).not.toHaveCSS('outline-style', 'none');
    await expect(customers).toHaveCSS('font-weight', '700');
    await expect(accounts).toHaveCSS('font-weight', '500');

    if (feature.path === 'accounts') {
      await page.keyboard.press('Tab');
      await expect(accounts).toBeFocused();
      await expect(accounts).not.toHaveCSS('outline-style', 'none');
      await page.keyboard.press('Enter');
      await expect(page.getByRole('heading', { name: feature.label })).toBeFocused();
      await expect(page.locator('tbody tr').first()).toBeVisible();
    } else {
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Enter');
    }

    await page.keyboard.press('Tab');
    const region = page.getByRole('region', { name: feature.region });
    await expect(region).toBeFocused();
    await expect(region).not.toHaveCSS('outline-style', 'none');
    await page.keyboard.press('Tab');
    const link = page.locator('tbody tr').first().getByRole('link');
    await expect(link).toBeFocused();
    await expect(link).not.toHaveCSS('outline-style', 'none');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await page.keyboard.press('Tab');
    const back = page.locator('.back-link');
    await expect(back).toBeFocused();
    await expect(back).not.toHaveCSS('outline-style', 'none');
  });
}

test('provides at least 24 by 24 CSS pixel shell navigation targets', async ({ page }) => {
  await page.goto('/customers');
  await expect(page.locator('tbody tr').first()).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();

  for (const target of [
    page.getByRole('link', { name: 'Skip to main content' }),
    page.getByRole('navigation').getByRole('link', { name: 'Customers' }),
    page.getByRole('navigation').getByRole('link', { name: 'Accounts' }),
  ]) {
    const box = await target.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      expect(box.width).toBeGreaterThanOrEqual(24);
      expect(box.height).toBeGreaterThanOrEqual(24);
    }
  }
});
