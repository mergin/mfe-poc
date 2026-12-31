import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type TestInfo } from '@playwright/test';

async function scanAccessibility(page: Page, testInfo: TestInfo) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();

  await testInfo.attach('axe-results', {
    body: JSON.stringify(results, null, 2),
    contentType: 'application/json',
  });

  return results;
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
    const blockingViolations = results.violations.filter(
      violation => violation.impact !== 'minor' && violation.impact !== 'moderate',
    );
    const nonBlockingViolations = results.violations.filter(
      violation => violation.impact === 'minor' || violation.impact === 'moderate',
    );
    if (nonBlockingViolations.length > 0) {
      console.warn(`Non-blocking axe violations on ${route.path}:`, nonBlockingViolations);
    }

    expect(blockingViolations).toEqual([]);
  });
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
