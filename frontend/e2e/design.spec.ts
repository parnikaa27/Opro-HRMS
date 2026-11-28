import { expect, Page, test } from '@playwright/test';

// The look, checked on every page: nothing errors, nothing is wider than the screen, cards keep their gap, the fonts load
// and the logo is where people expect it. These read the layout itself, so a few look at the design's class names.

const WIDTHS = [375, 768, 900, 1024, 1280];
const HEIGHT = 900;
const CARD_GAP = 8;

const ROLES = [
  { role: 'an employee', id: 'OPR-0018', routes: ['/', '/attendance', '/leave', '/calendar', '/documents', '/performance', '/profile'] },
  { role: 'an HOD', id: 'OPR-0004', routes: ['/team', '/team/people', '/team/approvals', '/team/attendance', '/team/performance', '/team/calendar', '/team/OPR-0018'] },
  {
    role: 'HR',
    id: 'OPR-0002',
    routes: ['/hr', '/hr/dashboard', '/hr/people', '/hr/people/new', '/hr/people/OPR-0018', '/hr/calendar', '/hr/visas', '/hr/inbox', '/hr/announcements', '/hr/performance', '/hr/policy', '/hr/reports'],
  },
  {
    role: 'a super admin',
    id: 'OPR-0001',
    routes: ['/company', '/company/dashboard', '/company/attendance', '/company/leave', '/company/performance', '/company/calendar', '/company/reports', '/company/OPR-0018'],
  },
];

const signInAs = async (page: Page, employeeId: string) => {
  await page.goto('/login');
  await page.getByTestId(`login-as-${employeeId}`).click();
  await expect(page.getByTestId('logo').first()).toBeVisible();
  await expect(page).not.toHaveURL(/\/login$/);
  // Let the page change finish. Resizing the window halfway through one makes the browser drop it with an error.
  await page.waitForLoadState('networkidle');
};

// Everything the browser complains about while a test runs.
const collectErrors = (page: Page) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(`${page.url()}: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => errors.push(`${page.url()}: ${error.message}`));
  page.on('response', (response) => {
    if (response.status() >= 500) {
      errors.push(`${response.status()} ${response.url()}`);
    }
  });
  return errors;
};

const settle = async (page: Page) => {
  await page.waitForLoadState('networkidle');
  await expect(page.getByTestId('list-loading')).toHaveCount(0);
  await expect(page.getByTestId('route-progress')).toHaveCount(0);
};

// How far the page spills past the screen, and every pair of cards that sit closer than the design's gap.
const measure = (page: Page) =>
  page.evaluate((gap) => {
    // Figures in a strip are cells of one card, so the strip counts and its cells don't.
    const cards = [...document.querySelectorAll('main .card:not(.summary-row > *), main .manager-stats, main .summary-row, main .welcome, main .id-card')]
      .filter((card) => card.getClientRects().length > 0)
      .map((card) => ({ card, box: card.getBoundingClientRect() }));
    const label = ({ card }: (typeof cards)[number]) => card.getAttribute('data-testid') ?? card.className;
    const touching = cards.flatMap((first) =>
      cards
        .filter((second) => second !== first && !first.card.contains(second.card) && !second.card.contains(first.card))
        .filter((second) => second.box.left < first.box.right && first.box.left < second.box.right)
        .filter((second) => second.box.top >= first.box.bottom - 1 && second.box.top - first.box.bottom < gap)
        .map((second) => `${label(first)} | ${label(second)}`),
    );
    const clipped = [...document.querySelectorAll('.circle-progress')]
      .filter((ring) => {
        const outer = ring.getBoundingClientRect();
        return [...ring.querySelectorAll('strong, span')].some((text) => {
          const inner = text.getBoundingClientRect();
          return inner.width > 0 && (inner.left < outer.left || inner.right > outer.right);
        });
      })
      .map((ring) => ring.getAttribute('aria-label') ?? 'ring');
    return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, touching, clipped };
  }, CARD_GAP);

for (const { role, id, routes } of ROLES) {
  test(`every page ${role} opens fits the screen, keeps its spacing and logs no errors`, async ({ page }) => {
    test.slow();
    const errors = collectErrors(page);
    await signInAs(page, id);

    for (const route of routes) {
      await page.setViewportSize({ width: WIDTHS[WIDTHS.length - 1], height: HEIGHT });
      await page.goto(route);
      await settle(page);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();

      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: HEIGHT });
        const { overflow, touching, clipped } = await measure(page);

        expect.soft(overflow, `${route} is wider than a ${width}px screen`).toBeLessThanOrEqual(0);
        expect.soft(touching, `cards touching on ${route} at ${width}px`).toEqual([]);
        expect.soft(clipped, `ring text spills out on ${route} at ${width}px`).toEqual([]);
      }
    }

    expect(errors).toEqual([]);
  });
}

for (const { role, id, routes } of ROLES) {
  test(`no page ${role} opens says "nothing here" or shows a zero before its data arrives`, async ({ page }) => {
    test.slow();
    await signInAs(page, id);
    // Every answer but the session's is held at a gate, so each page is looked at while it is still loading.
    let open: () => void = () => undefined;
    let gate = Promise.resolve();
    const shut = () => {
      gate = new Promise<void>((resolve) => (open = resolve));
    };
    await page.route('**/api/**', async (route) => {
      if (!/\/api\/(me|session)/.test(route.request().url())) {
        await gate;
      }
      await route.continue().catch(() => undefined);
    });

    for (const route of routes) {
      shut();
      await page.goto(route);
      // Some pages take their heading from the data, so the page being up is the splash going and the page area showing.
      await expect(page.getByTestId('boot-splash')).toHaveCount(0);
      await expect(page.getByRole('main')).toBeVisible();

      // An empty state, or a figure that isn't marked as loading, would be a claim the page can't back yet.
      const early = await page.evaluate(() => ({
        emptyStates: [...document.querySelectorAll('main .attendance-off')].filter((note) => note.getClientRects().length > 0).map((note) => note.textContent?.trim()),
        figures: [...document.querySelectorAll('main :is([data-testid^=stat-], [data-testid^=metric-], [data-testid=days-available])')]
          .filter((figure) => figure.getClientRects().length > 0 && !figure.closest('.is-loading'))
          .map((figure) => `${figure.getAttribute('data-testid')}: ${figure.textContent?.trim()}`),
      }));
      expect.soft(early.emptyStates, `${route} shows an empty state while loading`).toEqual([]);
      expect.soft(early.figures, `${route} shows figures while loading`).toEqual([]);

      open();
      await settle(page);
    }
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });
}

for (const { role, id, routes } of ROLES) {
  test(`when the server fails, every page ${role} opens says so, with no "nothing here" and no zeros`, async ({ page }) => {
    test.slow();
    await signInAs(page, id);
    await page.route('**/api/**', async (route) => {
      if (/\/api\/(me|session)/.test(route.request().url())) {
        await route.continue();
      } else {
        await route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Something broke"}' });
      }
    });

    for (const route of routes) {
      await page.goto(route);
      await expect(page.getByTestId('boot-splash')).toHaveCount(0);
      await expect(page.getByRole('main')).toBeVisible();
      await expect(page.getByTestId('list-loading')).toHaveCount(0);

      // With nothing from the server, a note may only say that something didn't load, and no figure has anything to show.
      const shown = await page.evaluate(() => ({
        claims: [...document.querySelectorAll('main .attendance-off')]
          .filter((note) => note.getClientRects().length > 0 && !/didn.t load/.test(note.textContent ?? ''))
          .map((note) => note.textContent?.trim()),
        figures: [...document.querySelectorAll('main :is([data-testid^=stat-], [data-testid^=metric-], [data-testid=days-available])')]
          .filter((figure) => figure.getClientRects().length > 0 && !figure.closest('.is-loading'))
          .map((figure) => `${figure.getAttribute('data-testid')}: ${figure.textContent?.trim()}`),
      }));
      expect.soft(shown.claims, `${route} makes a claim the server never backed`).toEqual([]);
      expect.soft(shown.figures, `${route} shows figures the server never sent`).toEqual([]);
    }
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });
}

test('the sign in page shows the logo, fits a phone and logs no errors', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 375, height: 812 });

  await page.goto('/login');
  await expect(page.getByTestId('login-as-OPR-0018')).toBeVisible();

  await expect(page.getByTestId('logo')).toBeVisible();
  expect((await measure(page)).overflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test('the opening splash shows the mark first, then makes way for the app', async ({ page }) => {
  // Hold the app's scripts back, so the page is still the splash when we look.
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/*.js', async (route) => {
    await held;
    await route.continue();
  });

  await page.goto('/login', { waitUntil: 'commit' });
  await expect(page.getByTestId('boot-splash')).toBeVisible();

  release();
  await expect(page.getByTestId('login-as-OPR-0018')).toBeVisible();
  await expect(page.getByTestId('boot-splash')).toHaveCount(0);
});

test('a slow page shows the loading line, and it goes once the page is there', async ({ page }) => {
  await signInAs(page, 'OPR-0018');
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => (release = resolve));
  // The next page's own code, held back like a slow connection would.
  await page.route(/chunk-.*\.js/, async (route) => {
    await held;
    await route.continue();
  });

  await page.getByTestId('nav-leave').click();
  await expect(page.getByTestId('route-progress')).toBeVisible();

  release();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Leave & time off');
  await expect(page.getByTestId('route-progress')).toHaveCount(0);
});

test('the keyboard never leaves focus hidden under the sticky header', async ({ page }) => {
  await signInAs(page, 'OPR-0002');
  await page.setViewportSize({ width: 1280, height: 700 });
  await page.goto('/hr/policy');
  await settle(page);

  // Down the long Policies page and back up, which is when a browser scrolls a field to the very top.
  const hidden: string[] = [];
  for (const key of [...Array<string>(60).fill('Tab'), ...Array<string>(60).fill('Shift+Tab')]) {
    await page.keyboard.press(key);
    const under = await page.evaluate(() => {
      const focused = document.activeElement;
      // The skip link floats above the header on purpose.
      if (!focused || focused === document.body || focused.closest('header, aside') || focused.textContent?.includes('Skip to content')) {
        return undefined;
      }
      const header = document.querySelector('.topbar')?.getBoundingClientRect();
      return header && focused.getBoundingClientRect().top < header.bottom ? (focused.getAttribute('data-testid') ?? focused.tagName) : undefined;
    });
    if (under) {
      hidden.push(under);
    }
  }

  expect([...new Set(hidden)]).toEqual([]);
});

test('a button says it is saving while a save is on its way', async ({ page }) => {
  await signInAs(page, 'OPR-0002');
  await page.goto('/hr/policy');
  const save = page.getByTestId('steps-submit');
  await expect(save).toBeEnabled();
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/hr/approval-rules', async (route) => {
    if (route.request().method() !== 'GET') {
      await held;
    }
    await route.continue();
  });

  await save.click();
  await expect(save).toHaveAttribute('aria-busy', 'true');
  await expect(save).toBeDisabled();

  release();
  await expect(save).toHaveAttribute('aria-busy', 'false');
});

test('headings and text use Opro’s typeface, loaded from this site', async ({ page }) => {
  const fontHosts = new Set<string>();
  page.on('request', (request) => {
    if (request.resourceType() === 'font') {
      fontHosts.add(new URL(request.url()).host);
    }
  });
  await signInAs(page, 'OPR-0018');
  await page.evaluate(() => document.fonts.ready);

  await expect(page.getByTestId('greeting')).toHaveCSS('font-family', /Hanken Grotesk/);
  await expect(page.locator('body')).toHaveCSS('font-family', /Hanken Grotesk/);
  expect(await page.evaluate(() => document.fonts.check('650 20px "Hanken Grotesk Variable"') && document.fonts.check('14px "Hanken Grotesk Variable"'))).toBe(true);
  expect([...fontHosts]).toEqual([new URL(page.url()).host]);
});

test('the logo sits in the side rail, the footer and on the staff card', async ({ page }) => {
  await signInAs(page, 'OPR-0018');

  await expect(page.getByRole('complementary').getByTestId('logo')).toBeVisible();
  await expect(page.getByRole('contentinfo').getByTestId('logo')).toBeVisible();
  await expect(page.getByTestId('employee-card').getByTestId('logo')).toBeVisible();
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', 'favicon.png');
});

test('someone who asks for less motion gets none', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await signInAs(page, 'OPR-0018');

  const durations = await page.evaluate(() => document.getAnimations().map((animation) => animation.effect?.getComputedTiming().duration ?? 0));

  expect(durations.every((duration) => duration === 0)).toBe(true);
});

test('dark mode keeps every page free of errors and inside the screen', async ({ page }) => {
  const errors = collectErrors(page);
  await page.emulateMedia({ colorScheme: 'dark' });
  await signInAs(page, 'OPR-0002');

  for (const route of ['/', '/hr', '/hr/dashboard', '/hr/policy']) {
    await page.goto(route);
    await settle(page);
    expect((await measure(page)).overflow, `${route} in dark`).toBeLessThanOrEqual(0);
  }

  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
  expect(errors).toEqual([]);
});
