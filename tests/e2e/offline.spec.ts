import { expect, test } from '@playwright/test';

// The service worker is required here, so this file overrides the global "block" setting.
test.use({ serviceWorkers: 'allow' });

test('after the initial cache, a game can be started and continued offline (AC8)', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Offline emulation with service workers is Chromium-only');
  await page.goto('/');
  // Wait until the service worker has installed, precached and taken control.
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) => {
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), {
          once: true,
        });
        // A first-time worker only controls the page after a reload.
        setTimeout(resolve, 3000);
      });
    }
    return registration.active?.state;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: /Start game|Spiel starten/ }).click();
  await page.getByRole('button', { name: /Let’s talk|Los geht’s/ }).click();
  await expect(page.locator('.question-text')).not.toBeEmpty();
  await page.getByRole('button', { name: /Next question|Nächste Frage/ }).click();

  await page.reload();
  await expect(page.getByRole('button', { name: /Resume game|Spiel fortsetzen/ })).toBeVisible();
  await context.setOffline(false);
});
