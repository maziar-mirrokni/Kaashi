// Shared steps for the end-to-end tests.

import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page } from '@playwright/test';

/** A name no other test uses, so tests can share one database. */
export function uniqueSuffix(): string {
  return `${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

/**
 * Checks the page with axe against WCAG 2.1 A and AA, which includes "every
 * input has a label". Fails on any violation, listing each one.
 */
export async function expectNoAccessibilityViolations(page: Page): Promise<void> {
  // Wait for transitions such as a dialog fading in: colours measured halfway
  // through would fail the contrast check.
  await page.waitForFunction(() => document.getAnimations().length === 0);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const summary = results.violations.flatMap((violation) =>
    violation.nodes.map(
      (node) =>
        `${violation.id}: ${violation.help}\n  at ${node.html}\n  ${node.failureSummary ?? ''}`,
    ),
  );
  expect(summary, 'accessibility violations').toEqual([]);
}

/**
 * Presses Tab until `target` has focus, proving it can be reached with the
 * keyboard. Fails if it is not reached within `maxTabs` presses.
 */
export async function tabTo(page: Page, target: Locator, maxTabs = 40): Promise<void> {
  for (let presses = 0; presses < maxTabs; presses++) {
    if (await target.evaluate((element) => element === document.activeElement)) {
      return;
    }
    await page.keyboard.press('Tab');
  }
  await expect(target, `reachable with Tab within ${maxTabs} presses`).toBeFocused();
}
