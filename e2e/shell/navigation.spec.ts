import { expect, test } from '@playwright/test';

/**
 * Verifies shell-level navigation between remotes.
 */
test('redirects to customers and allows switching to accounts and back', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveURL(/\/customers$/);
  await expect(page.getByRole('heading', { name: 'Customers' })).toBeVisible();
  await expect(page).toHaveTitle('Customers | Microfrontend POC');
  await expect(page.getByRole('link', { name: 'Customers' })).toHaveAttribute(
    'aria-current',
    'page',
  );

  await page.getByRole('link', { name: 'Accounts' }).click();
  await expect(page).toHaveURL(/\/accounts$/);
  await expect(page.getByRole('heading', { name: 'Accounts' })).toBeVisible();
  await expect(page).toHaveTitle('Accounts | Microfrontend POC');
  await expect(page.getByRole('link', { name: 'Accounts' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.getByRole('heading', { name: 'Accounts' })).toBeFocused();

  await page.getByRole('link', { name: 'Customers' }).click();
  await expect(page).toHaveURL(/\/customers$/);
  await expect(page.getByRole('heading', { name: 'Customers' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Customers' })).toBeFocused();
});

test('provides skip navigation and a visible focus state', async ({ page }) => {
  await page.goto('/customers');
  await expect(page.getByRole('heading', { name: 'Customers' })).toBeVisible();
  await expect(page.locator('body')).toBeFocused();

  await page.keyboard.press('Tab');
  const skipLink = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toBeVisible();

  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
});

test('navigates from the shell to a remote using only the keyboard', async ({ page }) => {
  await page.goto('/customers');
  await expect(page.getByRole('heading', { name: 'Customers' })).toBeVisible();

  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Customers' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Accounts' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Accounts' })).toBeFocused();
  await expect(page.locator('tbody tr').first()).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('region', { name: 'Account list' })).toBeFocused();
  await page.keyboard.press('Tab');
  const firstView = page.locator('tbody tr').first().getByRole('link', { name: /View/ });
  await expect(firstView).toBeFocused();
  await expect(firstView).toHaveCSS('outline-style', 'solid');
  await expect(firstView).toHaveCSS('outline-width', '3px');
});

for (const feature of [
  { path: 'customers', label: 'Customers', id: 'c-001', record: 'Alice Martínez' },
  { path: 'accounts', label: 'Accounts', id: 'a-001', record: 'ES12-0049-0001' },
]) {
  test(`navigates the ${feature.path} list and detail using only the keyboard`, async ({
    page,
  }) => {
    await page.goto(`/${feature.path}`);
    const links = page.locator('tbody tr').getByRole('link', { name: /View/ });
    await expect(links.first()).toBeVisible();

    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('region', {
        name: feature.path === 'customers' ? 'Customer list' : 'Account list',
      }),
    ).toBeFocused();

    const count = await links.count();
    for (let index = 0; index < count; index++) {
      await page.keyboard.press('Tab');
      await expect(links.nth(index)).toBeFocused();
    }
    for (let index = count - 2; index >= 0; index--) {
      await page.keyboard.press('Shift+Tab');
      await expect(links.nth(index)).toBeFocused();
    }

    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`/${feature.path}/${feature.id}$`));
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await expect(page.getByRole('heading', { name: new RegExp(feature.record) })).toBeVisible();
    await expect(page.getByRole('heading', { name: new RegExp(feature.record) })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('.back-link')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: feature.label })).toBeFocused();
  });
}

for (const feature of [
  { path: 'customers', label: 'Customers', title: 'Customer Detail', record: 'Alice Martínez' },
  { path: 'accounts', label: 'Accounts', title: 'Account Detail', record: 'ES12-0049-0001' },
]) {
  test(`keeps focus usable while ${feature.path} detail loads and on back navigation`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const originalFetch = window.fetch.bind(window);
      window.fetch = async (...args) => {
        const request = args[0];
        const url = request instanceof Request ? request.url : String(request);
        if (/\/v1\/(customers|accounts)\/[^/?]+(?:\?.*)?$/.test(url)) {
          await new Promise<void>(resolve => {
            window.addEventListener('release-detail-request', () => resolve(), { once: true });
            Reflect.set(window, 'detailRequestWaiting', true);
          });
        }
        return originalFetch(...args);
      };
    });

    await page.goto(`/${feature.path}`);
    await expect(page.locator('tbody tr').first()).toBeVisible();
    await page.locator('tbody tr').first().getByRole('link', { name: /View/ }).click();
    await page.waitForFunction(() => Reflect.get(window, 'detailRequestWaiting') === true);

    await expect(page.locator('#main-content .state-msg')).toContainText('Loading');
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await expect(page).toHaveTitle(`${feature.title} | Microfrontend POC`);
    const sectionLink = page.getByRole('navigation').getByRole('link', { name: feature.label });
    await expect(sectionLink).not.toHaveAttribute('aria-current', 'page');
    await expect(sectionLink.locator('..')).toHaveClass(/active/);

    await page.keyboard.press('Tab');
    const backLink = page.locator('.back-link');
    await expect(backLink).toBeFocused();
    await expect(backLink).toHaveCSS('outline-style', 'solid');
    await expect(backLink).toHaveCSS('outline-width', '3px');
    await page.evaluate(() => window.dispatchEvent(new Event('release-detail-request')));
    await expect(page.getByRole('heading', { name: new RegExp(feature.record) })).toBeVisible();
    await expect(backLink).toBeFocused();

    await page.goBack();
    await expect(page.getByRole('heading', { name: feature.label })).toBeFocused();
    await expect(sectionLink).toHaveAttribute('aria-current', 'page');
  });
}

test('reflows the shell header at a 320px viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/customers');

  await expect(page.getByRole('banner')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
  for (const name of ['Customers', 'Accounts']) {
    const link = page.getByRole('navigation').getByRole('link', { name });
    const box = await link.boundingBox();
    if (!box) {
      throw new Error(`${name} navigation link has no bounding box`);
    }
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
  }

  const hasPageOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(hasPageOverflow).toBe(false);
});

for (const feature of [
  { path: 'customers', caption: 'Customer list' },
  { path: 'accounts', caption: 'Account list' },
]) {
  test(`allows keyboard scrolling of the ${feature.path} table at 320px`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(`/${feature.path}`);
    const region = page.getByRole('region', { name: feature.caption });
    await expect(region).toBeVisible();
    await expect(page.getByText('Scroll horizontally to see the full table.')).toBeVisible();
    expect(await region.evaluate(element => element.scrollWidth > element.clientWidth)).toBe(true);

    await region.focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => region.evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
  });
}

for (const feature of [
  {
    url: 'http://localhost:4201/customers',
    heading: 'Customers',
    link: 'View customer Alice Martínez',
    detailTitle: 'Customer Detail | Microfrontend POC',
  },
  {
    url: 'http://localhost:4202/accounts',
    heading: 'Accounts',
    link: 'View account ES12-0049-0001',
    detailTitle: 'Account Detail | Microfrontend POC',
  },
]) {
  test(`loads translated labels when ${feature.heading} runs standalone`, async ({ page }) => {
    await page.goto(feature.url);
    await expect(page.getByRole('heading', { name: feature.heading })).toBeVisible();
    await expect(page).toHaveTitle(`${feature.heading} | Microfrontend POC`);
    await expect(page.getByRole('link', { name: feature.link })).toBeVisible();
    await page.getByRole('link', { name: feature.link }).click();
    await expect(page).toHaveTitle(feature.detailTitle);
  });
}
