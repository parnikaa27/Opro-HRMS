import { expect, Page, test } from '@playwright/test';

// Pictures of the main screens, compared with the ones saved beside this file. Run with `npm run test:visual`.
// After a change that is meant to move things, look at the new pictures and save them with `npm run test:visual:update`.
// The mock's clock and the browser's are pinned to the same morning (see playwright.config.ts), so the data never drifts.

const NOW = new Date('2026-11-12T10:30:00+05:00');
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 375, height: 812 };

const open = async (page: Page, { employeeId, route }: { employeeId?: string; route?: string }) => {
  await page.clock.setFixedTime(NOW);
  await page.goto('/login');
  if (employeeId) {
    await page.getByTestId(`login-as-${employeeId}`).click();
    await expect(page).not.toHaveURL(/\/login$/);
    await page.waitForLoadState('networkidle');
    if (route) {
      await page.goto(route);
    }
  }
  await page.waitForLoadState('networkidle');
  await expect(page.getByTestId('list-loading')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
};

const SCREENS = [
  { name: 'sign-in' },
  { name: 'overview', employeeId: 'OPR-0018', route: '/' },
  { name: 'attendance', employeeId: 'OPR-0018', route: '/attendance' },
  { name: 'leave', employeeId: 'OPR-0018', route: '/leave' },
  { name: 'calendar', employeeId: 'OPR-0018', route: '/calendar' },
  { name: 'documents', employeeId: 'OPR-0018', route: '/documents' },
  { name: 'performance', employeeId: 'OPR-0018', route: '/performance' },
  { name: 'profile', employeeId: 'OPR-0018', route: '/profile' },
  { name: 'team-overview', employeeId: 'OPR-0004', route: '/team' },
  { name: 'team-people', employeeId: 'OPR-0004', route: '/team/people' },
  { name: 'team-approvals', employeeId: 'OPR-0004', route: '/team/approvals' },
  { name: 'hr-overview', employeeId: 'OPR-0002', route: '/hr' },
  { name: 'hr-dashboard', employeeId: 'OPR-0002', route: '/hr/dashboard' },
  { name: 'hr-inbox', employeeId: 'OPR-0002', route: '/hr/inbox' },
  { name: 'hr-policies', employeeId: 'OPR-0002', route: '/hr/policy' },
  { name: 'company', employeeId: 'OPR-0001', route: '/company' },
];

for (const { name, employeeId, route } of SCREENS) {
  test(`${name} looks as saved`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await open(page, { employeeId, route });

    await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true });
  });
}

for (const { name, employeeId, route } of SCREENS.filter((screen) => ['sign-in', 'overview', 'leave', 'hr-dashboard'].includes(screen.name))) {
  test(`${name} looks as saved in dark`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.emulateMedia({ colorScheme: 'dark' });
    await open(page, { employeeId, route });

    await expect(page).toHaveScreenshot(`${name}-dark.png`, { fullPage: true });
  });

  test(`${name} looks as saved on a phone`, async ({ page }) => {
    await page.setViewportSize(PHONE);
    await open(page, { employeeId, route });

    await expect(page).toHaveScreenshot(`${name}-phone.png`, { fullPage: true });
  });
}

test('the leave request form looks as saved', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await open(page, { employeeId: 'OPR-0018', route: '/leave' });

  await page.getByTestId('apply-leave').click();

  await expect(page).toHaveScreenshot('leave-form.png');
});

test('the phone menu looks as saved', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await open(page, { employeeId: 'OPR-0002', route: '/hr' });

  await page.getByTestId('open-menu').click();

  await expect(page).toHaveScreenshot('phone-menu.png');
});

test('the notifications panel looks as saved', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await open(page, { employeeId: 'OPR-0018', route: '/' });

  await page.getByTestId('notifications-button').click();

  await expect(page).toHaveScreenshot('notifications.png');
});
