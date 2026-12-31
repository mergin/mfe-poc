import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

for (const feature of [
  {
    name: 'Customers',
    port: 4201,
    healthy: 'Accounts',
    healthyPath: '/accounts',
    detailPath: '/customers/c-001',
    detailHeading: 'Alice Martínez',
  },
  {
    name: 'Accounts',
    port: 4202,
    healthy: 'Customers',
    healthyPath: '/customers',
    detailPath: '/accounts/a-001',
    detailHeading: 'Account number ES12-0049-0001',
  },
]) {
  for (const failure of [
    { name: 'unavailable', status: 503, body: 'Unavailable' },
    { name: 'malformed', status: 200, body: '{"invalid":' },
  ]) {
    test(`recovers when the ${feature.name} remote entry is ${failure.name}`, async ({ page }) => {
      const remoteEntry = `http://localhost:${feature.port}/remoteEntry.json`;
      await page.route(remoteEntry, route =>
        route.fulfill({
          status: failure.status,
          contentType: 'application/json',
          body: failure.body,
        }),
      );

      await page.goto(feature.healthyPath);
      await expect(page.getByRole('heading', { name: feature.healthy })).toBeVisible();
      await expect(page.locator('tbody tr').first()).toBeVisible();

      await page.getByRole('navigation').getByRole('link', { name: feature.name }).click();
      const heading = page.getByRole('heading', { name: `${feature.name} unavailable` });
      await expect(heading).toBeFocused();
      await expect(page.getByRole('alert')).toHaveText(
        'This feature could not be loaded. Please try again.',
      );
      await expect(page).toHaveTitle('Feature unavailable | Microfrontend POC');
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze();
      expect(results.violations).toEqual([]);

      await page.getByRole('navigation').getByRole('link', { name: feature.healthy }).click();
      await expect(page.getByRole('heading', { name: feature.healthy })).toBeFocused();

      await page.getByRole('navigation').getByRole('link', { name: feature.name }).click();
      await expect(heading).toBeFocused();
      await page.unroute(remoteEntry);
      await page.keyboard.press('Tab');
      await expect(page.getByRole('button', { name: 'Try again' })).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(new RegExp(`/${feature.name.toLowerCase()}$`));
      await expect(page.getByRole('heading', { name: feature.name, exact: true })).toBeVisible();
      await expect(page.locator('tbody tr').first()).toBeVisible();
    });
  }

  test(`retries a direct ${feature.name} detail link after a remote outage`, async ({ page }) => {
    const remoteEntry = `http://localhost:${feature.port}/remoteEntry.json`;
    await page.route(remoteEntry, route => route.fulfill({ status: 503, body: 'Unavailable' }));

    await page.goto(feature.detailPath);
    await expect(page.getByRole('heading', { name: `${feature.name} unavailable` })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${feature.detailPath}$`));

    await page.unroute(remoteEntry);
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page).toHaveURL(new RegExp(`${feature.detailPath}$`));
    await expect(page.getByRole('heading', { name: feature.detailHeading })).toBeVisible();
  });
}
