import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const openAllDetails = (page: Page) =>
  page.evaluate(() =>
    document.querySelectorAll('details').forEach((element) => (element.open = true)),
  );

const pages = [
  { name: 'front page', path: '/', heading: 'Tuomas Salminen' },
  {
    name: 'thesis page',
    path: '/projects/contract-review-llms/',
    heading: 'Contract review with large language models',
  },
  {
    name: 'ball game page',
    path: '/projects/webgl-physics/',
    heading: '3D graphics in the browser',
  },
  { name: 'chat page', path: '/ask/', heading: 'Ask about me' },
];
const [, { path: thesisPath }, { path: ballGamePath }] = pages;

for (const { name, path, heading } of pages) {
  test(`${name} loads without errors or CSP violations`, async ({ page }) => {
    const problems: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(message.text());
    });
    page.on('pageerror', (error) => problems.push(error.message));

    const response = await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    await page.evaluate(() => document.fonts.ready);

    const csp = response?.headers()['content-security-policy'];
    expect(csp).toContain("default-src 'none'");
    expect(csp).not.toContain('unsafe');
    expect(problems).toEqual([]);
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`${name} text has a contrast of at least 7:1 in the ${colorScheme} theme`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      await openAllDetails(page);
      const { violations } = await new AxeBuilder({ page })
        .withRules('color-contrast-enhanced')
        .analyze();
      expect(violations).toEqual([]);
    });

    test(`${name} has no accessibility violations in the ${colorScheme} theme`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      await openAllDetails(page);
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze();
      expect(violations).toEqual([]);
    });
  }

  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [768, 1024],
    [960, 540],
    [1366, 650],
  ]) {
    test(`nothing is cut off on the ${name} at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      await openAllDetails(page);
      const hidden = await page.evaluate(() => {
        const root = document.documentElement;
        const sidebar = document.querySelector('.sidebar')!;
        return {
          sideways: root.scrollWidth - root.clientWidth,
          inSidebar: sidebar.scrollHeight - sidebar.clientHeight,
        };
      });
      expect(hidden).toEqual({ sideways: 0, inSidebar: 0 });
    });
  }
}

for (const { name, path, heading } of pages.slice(1)) {
  test(`the front page and the ${name} link to each other`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: heading }).click();
    await expect(page).toHaveURL(path);
    await page.getByRole('link', { name: 'Tuomas Salminen' }).click();
    await expect(page).toHaveURL('/');
  });
}

test.describe('score chart', () => {
  const rows = (page: Page) => page.getByRole('figure').getByRole('listitem');
  const barWidthInPercent = (page: Page, row: number) =>
    rows(page)
      .nth(row)
      .locator('svg')
      .evaluate((bar) => {
        const fill = bar.querySelector('[data-fill]')!.getBoundingClientRect().width;
        return Math.round((1000 * fill) / bar.getBoundingClientRect().width) / 10;
      });

  test('shows the chosen scores as numbers and as bars', async ({ page }) => {
    await page.goto(thesisPath);
    await expect(rows(page)).toHaveCount(7);
    await expect(rows(page).first()).toContainText('93.3');

    await page.getByLabel('Only with an answer').check();
    await page.getByLabel('Exact match').check();
    await expect(page.getByRole('figure')).toContainText(
      'Exact match score on the 1,154 questions that have an answer',
    );
    await expect(rows(page).first()).toContainText('74.7');
    await expect(rows(page).last()).toContainText('22.9');
    await expect.poll(() => barWidthInPercent(page, 0)).toBeCloseTo(74.7, 0);
    await expect.poll(() => barWidthInPercent(page, 6)).toBeCloseTo(22.9, 0);
  });

  test('can be used with the keyboard', async ({ page }) => {
    await page.goto(thesisPath);
    await page.getByLabel('All', { exact: true }).focus();
    await page.keyboard.press('ArrowDown');
    await expect(rows(page).first()).toContainText('82.0');
  });
});

test.describe('ball game', () => {
  const picture = (page: Page) =>
    page.getByRole('application', { name: 'Ball game' }).screenshot({ animations: 'allow' });

  test('stands still until it is played and again when paused', async ({ page }) => {
    await page.goto(ballGamePath);
    await expect(page.getByText('300 balls left')).toBeVisible();
    const beforePlaying = await picture(page);
    await page.waitForTimeout(300);
    expect(await picture(page)).toEqual(beforePlaying);

    await page.getByRole('button', { name: 'Play' }).click();
    await expect(page.getByText(/A step takes/)).toBeVisible();
    await expect(page.getByRole('application')).toBeFocused();
    expect(await picture(page)).not.toEqual(beforePlaying);

    await page.getByRole('button', { name: 'Pause' }).click();
    await page.waitForTimeout(300);
    const paused = await picture(page);
    await page.waitForTimeout(300);
    expect(await picture(page)).toEqual(paused);
  });

  test('starts over with the chosen number of balls', async ({ page }) => {
    await page.goto(ballGamePath);
    await page.getByLabel('100', { exact: true }).check();
    await expect(page.getByText('100 balls left')).toBeVisible();
    await expect(page.getByText('5,050 pairs of balls')).toBeVisible();
  });

  test('lets the keyboard go through every number of balls', async ({ page }) => {
    await page.goto(ballGamePath);
    await page.getByLabel('300', { exact: true }).focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByLabel('3,000')).toBeFocused();
    await expect(page.getByLabel('3,000')).toBeChecked();
  });

  test('pauses when it is scrolled out of view', async ({ page }) => {
    await page.goto(ballGamePath);
    await page.getByRole('button', { name: 'Play' }).click();
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await expect(page.locator('[data-play]')).toHaveText('Play');
  });
});

test('theme choice survives a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const light = await background();

  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  const dark = await background();
  expect(dark).not.toBe(light);

  await page.reload();
  expect(await background()).toBe(dark);
  await expect(page.getByRole('button', { name: 'Switch to light theme' })).toBeVisible();
});

test.describe('current section in the menu', () => {
  const jumpInsteadOfScrollingPastOtherSections = { reducedMotion: 'reduce' } as const;
  test.use({ contextOptions: jumpInsteadOfScrollingPastOtherSections });

  const sections = ['About', 'Experience', 'Projects', 'Education', 'Contact'];
  const waitForTwoFrames = (page: Page) =>
    page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
  const currentSection = async (page: Page) => {
    await waitForTwoFrames(page);
    return page.evaluate(() => document.querySelector('nav [aria-current]')?.textContent);
  };

  for (const [width, height] of [
    [390, 844],
    [1366, 650],
    [2560, 1440],
  ]) {
    test(`is the one whose link was followed at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      expect(await currentSection(page)).toBe('About');
      for (const name of sections.toReversed()) {
        await page.getByRole('navigation').getByRole('link', { name }).click();
        await expect(page.getByRole('heading', { level: 2, name })).toBeInViewport();
        expect(await currentSection(page)).toBe(name);
      }
    });

    test(`goes through every section while scrolling at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      const seen = new Set<string | null | undefined>();
      const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      for (let y = 0; y < end + 40; y += 40) {
        await page.evaluate((top) => scrollTo(0, top), y);
        seen.add(await currentSection(page));
      }
      expect([...seen]).toEqual(sections);
    });
  }
});

test('prints dark text on paper when the dark theme is on', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const color = () => page.evaluate(() => getComputedStyle(document.body).color);
  const lightThemeText = await color();
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await page.emulateMedia({ media: 'print' });
  expect(await color()).toBe(lightThemeText);
});

test('unknown addresses get the 404 page', async ({ page }) => {
  const response = await page.goto('/no-such-page');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the content is readable and the theme button stays hidden', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Experience' })).toBeVisible();
    await expect(page.locator('[data-theme-toggle]')).toBeHidden();
  });

  test('the ball game page says what the game needs', async ({ page }) => {
    await page.goto(ballGamePath);
    await expect(page.getByText('The game needs JavaScript and WebGL 2')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Play' })).toBeHidden();
  });

  test('the chat page says what the chat needs', async ({ page }) => {
    await page.goto('/ask/');
    await expect(page.getByText('The chat needs JavaScript')).toBeVisible();
    await expect(page.getByLabel('Your question')).toBeHidden();
  });

  test('the score chart shows its default view and the table has every score', async ({ page }) => {
    await page.goto(thesisPath);
    await expect(page.getByRole('figure').getByRole('listitem').first()).toContainText('93.3');
    await expect(page.getByRole('radio')).toHaveCount(0);
    await page.getByText('All scores in a table').click();
    await expect(page.getByRole('row', { name: /^BERT/ })).toContainText('58.5');
  });
});
