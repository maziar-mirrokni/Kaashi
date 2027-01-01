// The generated record form end to end: create a record through the form,
// then edit it, against the real server and database.

import { type APIRequestContext, expect, test } from '@playwright/test';
import { expectNoAccessibilityViolations, tabTo, uniqueSuffix } from './helpers';

/** Creates an object with one field of every type, through the schema API. */
async function createRequestObject(request: APIRequestContext): Promise<string> {
  const name = `request_${uniqueSuffix()}`;
  const response = await request.post('/api/schemas', {
    data: {
      formatVersion: 1,
      name,
      label: 'Purchase request',
      fields: [
        { name: 'title', type: 'text', required: true },
        { name: 'amount', type: 'number' },
        { name: 'needed_by', type: 'date' },
        { name: 'urgent', type: 'boolean' },
        { name: 'terms', label: 'I accept the terms', type: 'boolean', required: true },
        {
          name: 'decision',
          type: 'choice',
          options: [{ value: 'yes' }, { value: 'no' }, { value: 'needs_review' }],
        },
        {
          name: 'departments',
          type: 'multi_choice',
          options: [{ value: 'it', label: 'IT' }, { value: 'finance' }, { value: 'sales' }],
        },
      ],
    },
  });
  expect(response.status()).toBe(201);
  return name;
}

test('creates a record through the form, then edits it', async ({ page, request }) => {
  const object = await createRequestObject(request);

  await page.goto(`/objects/${object}`);
  await page.getByRole('link', { name: 'New record' }).click();
  await expect(page).toHaveURL(`/data/${object}/new`);
  await expect(page.getByRole('heading', { level: 1, name: 'New Purchase request' })).toBeVisible();

  // Saving with problems shows them and sends nothing.
  await page.getByRole('textbox', { name: 'Amount' }).fill('12,5');
  await page.getByRole('button', { name: 'Create Purchase request' }).click();
  await expect(page.getByRole('textbox', { name: 'Title' })).toBeFocused();
  await expect(page.getByRole('textbox', { name: 'Amount' })).toHaveAccessibleDescription(
    'Enter a number, such as 12 or 12.5',
  );
  await expect(
    page.getByRole('checkbox', { name: /I accept the terms/ }),
  ).toHaveAccessibleDescription('This must be checked');
  expect((await (await request.get(`/api/data/${object}`)).json()).items).toEqual([]);

  // Fill it in properly and create it.
  await page.getByRole('textbox', { name: 'Title' }).fill('Office chairs');
  await page.getByRole('textbox', { name: 'Amount' }).fill('12.5');
  await page.getByLabel('Needed by').fill('2027-01-31');
  await page.getByRole('checkbox', { name: /I accept the terms/ }).check();
  await page.getByRole('combobox', { name: 'Decision' }).selectOption({ label: 'Needs review' });
  const departments = page.getByRole('group', { name: 'Departments' });
  await departments.getByRole('checkbox', { name: 'Sales' }).check();
  await departments.getByRole('checkbox', { name: 'IT' }).check();
  await page.getByRole('button', { name: 'Create Purchase request' }).click();

  await expect(page.getByText('Purchase request created.')).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/data/${object}/[0-9a-f-]{36}$`));
  const id = page.url().split('/').pop() ?? '';
  expect(await (await request.get(`/api/data/${object}/${id}`)).json()).toMatchObject({
    title: 'Office chairs',
    amount: 12.5,
    needed_by: '2027-01-31',
    urgent: false,
    terms: true,
    decision: 'needs_review',
    departments: ['it', 'sales'],
  });

  // Edit it: the form starts from the stored values.
  await expect(
    page.getByRole('heading', { level: 1, name: 'Edit Purchase request' }),
  ).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Amount' })).toHaveValue('12.5');
  await page.getByRole('textbox', { name: 'Amount' }).fill('15');
  await page.getByRole('checkbox', { name: 'Urgent' }).check();
  await page.getByRole('combobox', { name: 'Decision' }).selectOption({ label: 'Yes' });
  await departments.getByRole('checkbox', { name: 'Sales' }).uncheck();
  await departments.getByRole('checkbox', { name: 'Finance' }).check();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();

  expect(await (await request.get(`/api/data/${object}/${id}`)).json()).toMatchObject({
    title: 'Office chairs',
    amount: 15,
    urgent: true,
    decision: 'yes',
    departments: ['it', 'finance'],
  });

  // A reload shows the saved values.
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Amount' })).toHaveValue('15');
  await expect(page.getByRole('checkbox', { name: 'Urgent' })).toBeChecked();
  await expect(page.getByRole('combobox', { name: 'Decision' })).toHaveValue('yes');
  await expect(departments.getByRole('checkbox', { name: 'Finance' })).toBeChecked();
  await expect(departments.getByRole('checkbox', { name: 'Sales' })).not.toBeChecked();
});

test('asks before leaving a form with unsaved changes', async ({ page, request }) => {
  const object = await createRequestObject(request);
  await page.goto(`/data/${object}/new`);

  await page.getByRole('textbox', { name: 'Title' }).fill('Desks');
  await page.getByRole('link', { name: 'Cancel' }).click();

  const dialog = page.getByRole('dialog', { name: 'Leave without saving?' });
  await expect(dialog).toBeVisible();
  await expectNoAccessibilityViolations(page);
  await dialog.getByRole('button', { name: 'Stay' }).click();
  await expect(page).toHaveURL(`/data/${object}/new`);
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Desks');

  await page.getByRole('link', { name: 'Cancel' }).click();
  await dialog.getByRole('button', { name: 'Leave' }).click();
  await expect(page).toHaveURL(`/objects/${object}`);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the form pages pass the accessibility checks (${colorScheme} mode)`, async ({
    page,
    request,
  }) => {
    await page.emulateMedia({ colorScheme });
    const object = await createRequestObject(request);

    await page.goto(`/data/${object}/new`);
    await expect(page.getByRole('textbox', { name: 'Title' })).toBeVisible();
    await expectNoAccessibilityViolations(page);

    // With every problem showing.
    await page.getByRole('button', { name: 'Create Purchase request' }).click();
    await expect(page.getByRole('textbox', { name: 'Title' })).toBeFocused();
    await expectNoAccessibilityViolations(page);

    const created = await request.post(`/api/data/${object}`, {
      data: { title: 'Lamps', terms: true },
    });
    const { id } = await created.json();
    await page.goto(`/data/${object}/${id}`);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Edit Purchase request' }),
    ).toBeVisible();
    await expectNoAccessibilityViolations(page);
  });
}

test('creates and edits a record with the keyboard only', async ({ page, request }) => {
  const object = await createRequestObject(request);
  const { keyboard } = page;
  await page.goto(`/data/${object}/new`);
  await expect(page.getByRole('textbox', { name: 'Title' })).toBeVisible();

  await tabTo(page, page.getByRole('textbox', { name: 'Title' }));
  await keyboard.type('Monitors');
  await tabTo(page, page.getByRole('textbox', { name: 'Amount' }));
  await keyboard.type('3');
  await tabTo(page, page.getByRole('checkbox', { name: /I accept the terms/ }));
  await keyboard.press('Space');
  await tabTo(page, page.getByRole('combobox', { name: 'Decision' }));
  await keyboard.type('N'); // a native select picks the first option starting with N
  await expect(page.getByRole('combobox', { name: 'Decision' })).toHaveValue('no');
  await tabTo(page, page.getByRole('button', { name: 'Create Purchase request' }));
  await keyboard.press('Enter');
  await expect(page.getByText('Purchase request created.')).toBeVisible();

  await tabTo(page, page.getByRole('checkbox', { name: 'Urgent' }));
  await keyboard.press('Space');
  await tabTo(
    page,
    page.getByRole('group', { name: 'Departments' }).getByRole('checkbox', { name: 'Finance' }),
  );
  await keyboard.press('Space');
  await tabTo(page, page.getByRole('button', { name: 'Save' }));
  await keyboard.press('Enter');
  await expect(page.getByText('Saved.')).toBeVisible();

  const id = page.url().split('/').pop() ?? '';
  expect(await (await request.get(`/api/data/${object}/${id}`)).json()).toMatchObject({
    title: 'Monitors',
    amount: 3,
    urgent: true,
    terms: true,
    decision: 'no',
    departments: ['finance'],
  });
});
