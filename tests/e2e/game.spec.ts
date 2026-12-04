import { expect, test, type Page } from '@playwright/test';

const SESSION_KEY = 'lets-talk:session';
const PREFERENCES_KEY = 'lets-talk:preferences';

async function openFresh(page: Page, language = 'en') {
  await page.addInitScript(
    ([prefsKey, lang]) => {
      // Start each test with English (or the requested language) and all categories.
      if (!localStorage.getItem(prefsKey) && lang) {
        localStorage.setItem(
          prefsKey,
          JSON.stringify({
            schemaVersion: 1,
            language: lang,
            theme: 'system',
            selectedCategoryIds: [
              'getting-to-know-you',
              'personal',
              'what-if',
              'discussion',
              'humor',
            ],
          }),
        );
      }
    },
    [PREFERENCES_KEY, language] as const,
  );
  await page.goto('/');
}

async function deselectAll(page: Page) {
  const pressed = page.getByRole('button', { pressed: true });
  while ((await pressed.count()) > 0) await pressed.first().click();
}

const question = (page: Page) => page.locator('.question-text');
const heading = (page: Page) => page.getByRole('heading', { level: 1 });

async function startWith(page: Page, categories: string[] | 'all') {
  await page.getByRole('button', { name: 'Start game' }).click();
  if (categories !== 'all') {
    // Deselect everything, then select the requested categories.
    await deselectAll(page);
    for (const name of categories)
      await page.getByRole('button', { name: new RegExp(name) }).click();
  }
  await page.getByRole('button', { name: /Let’s talk/ }).click();
}

test('home screen offers start, instructions and settings', async ({ page }) => {
  await openFresh(page);
  await expect(page.getByRole('heading', { name: 'lets talk' })).toBeVisible();
  await expect(page.getByText('Good conversations start with a question.')).toBeVisible();
  await page.getByRole('button', { name: 'How to play' }).click();
  await expect(heading(page)).toHaveText('How to play');
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible();
});

test('full session in one category: skip and next never repeat and end on completion', async ({
  page,
}) => {
  await openFresh(page);
  await startWith(page, ['Humor']);
  await expect(heading(page)).toHaveText('Question 1 of 30');
  // Skip every other new question. A skipped question comes back once at the end; skip it again.
  const seen = new Set<string>();
  const returned = new Set<string>();
  const done = page.getByRole('heading', { name: 'That’s the whole deck' });
  while (!(await done.isVisible())) {
    const text = (await question(page).textContent()) ?? '';
    let skip: boolean;
    if (seen.has(text)) {
      expect(returned.has(text)).toBe(false); // never more than one return
      returned.add(text);
      skip = true;
    } else {
      skip = seen.size % 2 === 1;
      seen.add(text);
    }
    await page.getByRole('button', { name: skip ? 'Skip' : 'Next question' }).click();
  }
  expect(seen.size).toBe(30);
  expect(returned.size).toBe(15);
  await expect(page.getByTestId('advanced-count')).toHaveText('15');
  await expect(page.getByTestId('skipped-count')).toHaveText('15');

  const before = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), SESSION_KEY);
  await page.getByRole('button', { name: 'Play again' }).click();
  await expect(heading(page)).toHaveText('Question 1 of 30');
  // AC7: a restart is a new session with a new shuffle.
  const after = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), SESSION_KEY);
  expect(after.id).not.toBe(before.id);
  expect(after.questionOrder).not.toEqual(before.questionOrder);
});

test('multiple categories update the available count', async ({ page }) => {
  await openFresh(page);
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByText('150 questions available')).toBeVisible();
  await page.getByRole('button', { name: /Discussion/ }).click();
  await page.getByRole('button', { name: /What If/ }).click();
  await expect(page.getByText('90 questions available')).toBeVisible();
  await deselectAll(page);
  await expect(page.getByRole('button', { name: /Let’s talk/ })).toBeDisabled();
  await page.getByRole('button', { name: /Personal/ }).click();
  await page.getByRole('button', { name: /Getting to Know You/ }).click();
  await page.getByRole('button', { name: /Let’s talk/ }).click();
  await expect(heading(page)).toHaveText('Question 1 of 60');
});

test('refresh restores order and position and offers resume', async ({ page }) => {
  await openFresh(page);
  await startWith(page, 'all');
  await page.getByRole('button', { name: 'Next question' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  const current = await question(page).textContent();
  const orderBefore = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!).questionOrder,
    SESSION_KEY,
  );

  await page.reload();
  const resume = page.getByRole('button', { name: /Resume game/ });
  // The skipped question moved to the end, so the position is still 2.
  await expect(resume).toContainText('Question 2 of 150');
  await resume.click();
  await expect(question(page)).toHaveText(current!);
  const orderAfter = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!).questionOrder,
    SESSION_KEY,
  );
  expect(orderAfter).toEqual(orderBefore);
});

test('ending a game asks for confirmation and prevents resumption', async ({ page }) => {
  await openFresh(page);
  await startWith(page, 'all');
  await page.getByRole('button', { name: 'End game' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Continue playing' }).click();
  await expect(heading(page)).toHaveText('Question 1 of 150');

  await page.getByRole('button', { name: 'End game' }).click();
  await dialog.getByRole('button', { name: 'End game' }).click();
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: /Resume game/ })).toHaveCount(0);

  // Restart creates a new session.
  await startWith(page, 'all');
  await expect(heading(page)).toHaveText('Question 1 of 150');
});

test('changing language during play keeps the current question and progress', async ({ page }) => {
  await openFresh(page);
  await startWith(page, 'all');
  await page.getByRole('button', { name: 'Next question' }).click();
  const id = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key)!);
    return s.questionOrder[s.currentIndex];
  }, SESSION_KEY);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('radio', { name: 'Deutsch' }).check();
  await page.getByRole('button', { name: 'Zurück' }).click();
  await expect(heading(page)).toHaveText('Frage 2 von 150');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  const idAfter = await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key)!);
    return s.questionOrder[s.currentIndex];
  }, SESSION_KEY);
  expect(idAfter).toBe(id);
  await expect(page.getByRole('button', { name: 'Nächste Frage' })).toBeVisible();
});

test('dark theme can be selected and persists', async ({ page }) => {
  await openFresh(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('radio', { name: 'Dark' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('invalid stored data shows a notice instead of silently restarting', async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, '{"corrupt": true'), SESSION_KEY);
  await openFresh(page);
  await expect(page.getByText(/saved game could not be restored/)).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await expect(page.getByText(/saved game could not be restored/)).toHaveCount(0);
  await startWith(page, 'all');
  await expect(heading(page)).toHaveText('Question 1 of 150');
});

test('rapid repeated taps never skip an unseen question', async ({ page }) => {
  await openFresh(page);
  await page.getByRole('button', { name: 'Start game' }).click();
  // A double tap on "Let's talk" must not also press "Next question", which appears in its place.
  await page.getByRole('button', { name: /Let’s talk/ }).dblclick();
  await expect(heading(page)).toHaveText('Question 1 of 150');
  await page.getByRole('button', { name: 'Next question' }).dblclick();
  await expect(heading(page)).toHaveText('Question 2 of 150');
  const index = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!).currentIndex,
    SESSION_KEY,
  );
  expect(index).toBe(1);
});

test('the whole flow works with the keyboard only', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Keyboard navigation is a desktop concern');
  await openFresh(page);
  // Tab to the primary action and activate it.
  const start = page.getByRole('button', { name: 'Start game' });
  for (let i = 0; i < 6 && !(await start.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press('Tab');
  }
  await expect(start).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(heading(page)).toHaveText('Choose your topics');
  await expect(heading(page)).toBeFocused();

  const letsTalk = page.getByRole('button', { name: /Let’s talk/ });
  for (
    let i = 0;
    i < 12 && !(await letsTalk.evaluate((el) => el === document.activeElement));
    i++
  ) {
    await page.keyboard.press('Tab');
  }
  await page.keyboard.press('Enter');
  await expect(heading(page)).toHaveText('Question 1 of 150');

  const next = page.getByRole('button', { name: 'Next question' });
  for (let i = 0; i < 8 && !(await next.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press('Tab');
  }
  await page.keyboard.press('Enter');
  await expect(heading(page)).toHaveText('Question 2 of 150');

  // Open the end dialog via keyboard; focus starts on the safe action and Escape cancels.
  await page.getByRole('button', { name: 'End game' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Continue playing' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
});

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('layout has no horizontal overflow', async ({ page }) => {
  await openFresh(page);
  await startWith(page, 'all');
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  await expect(page.getByRole('button', { name: 'Next question' })).toBeInViewport();
});

test('layout reflows at 320px with 200% text in German', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openFresh(page, 'de');
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  await page.getByRole('button', { name: 'Spiel starten' }).click();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: /Los geht’s/ }).click();
  await expect(heading(page)).toHaveText('Frage 1 von 150');
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  await expect(page.getByRole('button', { name: 'Einstellungen' })).toBeInViewport();
});
