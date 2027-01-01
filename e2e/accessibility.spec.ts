// Accessibility: every page passes axe's WCAG 2.1 A and AA checks (including
// labelled inputs), and the whole schema editor works with the keyboard only.

import { expect, test } from '@playwright/test';
import { expectNoAccessibilityViolations, tabTo, uniqueSuffix } from './helpers';

for (const colorScheme of ['light', 'dark'] as const) {
  test(`every page passes the accessibility checks (${colorScheme} mode)`, async ({
    page,
    request,
  }) => {
    await page.emulateMedia({ colorScheme });
    const name = `checked_${uniqueSuffix()}`;
    const created = await request.post('/api/schemas', {
      data: {
        formatVersion: 1,
        name,
        fields: [
          { name: 'title', type: 'text', required: true },
          { name: 'amount', type: 'number' },
        ],
      },
    });
    expect(created.status()).toBe(201);

    await page.goto('/objects');
    await expect(page.getByRole('link', { name: 'New object' })).toBeVisible();
    await expectNoAccessibilityViolations(page);

    await page.goto('/objects/new');
    await page.getByRole('button', { name: 'Add another field' }).click();
    await expectNoAccessibilityViolations(page);

    await page.goto(`/objects/${name}`);
    await expect(page.getByRole('table', { name: 'Fields' })).toBeVisible();
    await expectNoAccessibilityViolations(page);

    await page.getByRole('button', { name: 'Delete object' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectNoAccessibilityViolations(page);
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Delete field Amount' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectNoAccessibilityViolations(page);

    await page.goto('/nowhere');
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    await expectNoAccessibilityViolations(page);
  });
}

test('the accessibility check fails for an input without a label', async ({ page }) => {
  await page.goto('/objects');
  await expect(page.getByRole('link', { name: 'New object' })).toBeVisible();
  await page.evaluate(() =>
    document.querySelector('main')?.append(document.createElement('input')),
  );

  await expect(expectNoAccessibilityViolations(page)).rejects.toThrow(
    /label: Form elements must have labels/,
  );
});

test('creates and deletes an object with the keyboard only', async ({ page }) => {
  const suffix = uniqueSuffix();
  const label = `Keyboard ${suffix}`;
  const name = `keyboard_${suffix}`;
  const { keyboard } = page;

  await page.goto('/objects');
  await expect(page.getByRole('heading', { level: 1, name: 'Objects' })).toBeVisible();

  // The skip link is the first stop and moves focus past the header.
  await keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();

  await tabTo(page, page.getByRole('link', { name: 'New object' }));
  await keyboard.press('Enter');
  await expect(page).toHaveURL('/objects/new');

  await tabTo(page, page.getByLabel('Object label'));
  await keyboard.type(label);

  const first = page.getByRole('group', { name: 'Field 1' });
  await tabTo(page, first.getByLabel('Label'));
  await keyboard.type('Title');
  await tabTo(page, first.getByLabel('Required'));
  await keyboard.press('Space');
  await expect(first.getByLabel('Required')).toBeChecked();

  // "Add another field" moves focus to the new field's label.
  await tabTo(page, page.getByRole('button', { name: 'Add another field' }));
  await keyboard.press('Enter');
  const second = page.getByRole('group', { name: 'Field 2' });
  await expect(second.getByLabel('Label')).toBeFocused();
  await keyboard.type('Due date');
  await tabTo(page, second.getByLabel('Type'));
  await keyboard.type('D'); // a native select picks the first option starting with D
  await expect(second.getByLabel('Type')).toHaveValue('date');

  await tabTo(page, page.getByRole('button', { name: 'Create object' }));
  await keyboard.press('Enter');
  await expect(page).toHaveURL(`/objects/${name}`);
  const fields = page.getByRole('table', { name: 'Fields' });
  await expect(fields.getByRole('row', { name: /Title title Text Yes/ })).toBeVisible();
  await expect(fields.getByRole('row', { name: /Due date due_date Date No/ })).toBeVisible();

  // Delete a field.
  await tabTo(page, page.getByRole('button', { name: 'Delete field Due date' }));
  await keyboard.press('Enter');
  const fieldDialog = page.getByRole('dialog', { name: 'Delete the field "Due date"?' });
  await expect(fieldDialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await tabTo(page, fieldDialog.getByRole('button', { name: 'Delete' }));
  await keyboard.press('Enter');
  await expect(fieldDialog).toBeHidden();
  await expect(fields.getByRole('row', { name: /Due date/ })).toHaveCount(0);

  // Delete the object: the dialog focuses the confirmation input.
  await tabTo(page, page.getByRole('button', { name: 'Delete object' }));
  await keyboard.press('Enter');
  const objectDialog = page.getByRole('dialog', { name: `Delete the object "${label}"?` });
  await expect(objectDialog.getByLabel(`Type "${name}" to confirm`)).toBeFocused();
  await keyboard.type(name);
  await keyboard.press('Enter');

  await expect(page).toHaveURL('/objects');
  await expect(page.getByText(`Object "${label}" deleted.`)).toBeVisible();
});

test('no page scrolls sideways on a laptop screen', async ({ page, request }) => {
  const name = `wide_${uniqueSuffix()}`;
  await request.post('/api/schemas', {
    data: { formatVersion: 1, name, fields: [{ name: 'title', type: 'text' }] },
  });
  await page.setViewportSize({ width: 1024, height: 768 });

  for (const path of ['/objects', '/objects/new', `/objects/${name}`, `/data/${name}/new`]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `sideways scrolling on ${path}`).toBe(0);
  }
});
