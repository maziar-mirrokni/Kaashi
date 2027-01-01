// The schema editor end to end: create an object with fields through the UI,
// change its fields, and delete it, against the real server and database.

import { expect, test } from '@playwright/test';
import { expectNoAccessibilityViolations, uniqueSuffix } from './helpers';

test('creates an object with fields, changes its fields, and deletes it', async ({
  page,
  request,
}) => {
  const suffix = uniqueSuffix();
  const label = `Supplier ${suffix}`;
  const name = `supplier_${suffix}`;

  // Create the object with three fields.
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Objects' })).toBeVisible();
  await expect(page.getByRole('status').first()).toHaveText('Connected');
  await page.getByRole('link', { name: 'New object' }).click();

  await page.getByLabel('Object label').fill(label);
  await expect(page.getByLabel('Object name')).toHaveValue(name);

  const first = page.getByRole('group', { name: 'Field 1' });
  await first.getByLabel('Label').fill('Company name');
  await first.getByLabel('Required').check();

  await page.getByRole('button', { name: 'Add another field' }).click();
  const second = page.getByRole('group', { name: 'Field 2' });
  await second.getByLabel('Label').fill('Rating');
  await second.getByLabel('Type').selectOption({ label: 'Number' });

  await page.getByRole('button', { name: 'Add another field' }).click();
  const third = page.getByRole('group', { name: 'Field 3' });
  await third.getByLabel('Label').fill('Active');
  await third.getByLabel('Type').selectOption({ label: 'Checkbox' });

  await page.getByRole('button', { name: 'Create object' }).click();

  await expect(page).toHaveURL(`/objects/${name}`);
  await expect(page.getByRole('heading', { level: 1, name: label })).toBeVisible();
  await expect(page.getByText(`Object "${label}" created.`)).toBeVisible();
  const fields = page.getByRole('table', { name: 'Fields' });
  await expect(fields.getByRole('row')).toHaveCount(4);
  await expect(
    fields.getByRole('row', { name: /Company name company_name Text Yes/ }),
  ).toBeVisible();
  await expect(fields.getByRole('row', { name: /Rating rating Number No/ })).toBeVisible();
  await expect(fields.getByRole('row', { name: /Active active Checkbox No/ })).toBeVisible();

  // The object is real: the server stored it and serves its records.
  const schema = await request.get(`/api/schemas/${name}`);
  expect(schema.ok()).toBe(true);
  expect((await schema.json()).fields).toHaveLength(3);
  expect(await (await request.get(`/api/data/${name}`)).json()).toEqual({ items: [] });

  // Add a field.
  const addForm = page.getByRole('form', { name: 'Add a field' });
  await addForm.getByLabel('Label').fill('Since');
  await addForm.getByLabel('Type').selectOption({ label: 'Date' });
  await addForm.getByRole('button', { name: 'Add field' }).click();
  await expect(page.getByText('Field "Since" added.')).toBeVisible();
  await expect(fields.getByRole('row', { name: /Since since Date No/ })).toBeVisible();

  // Delete a field.
  await page.getByRole('button', { name: 'Delete field Rating' }).click();
  const fieldDialog = page.getByRole('dialog', { name: 'Delete the field "Rating"?' });
  await fieldDialog.getByRole('button', { name: 'Delete' }).click();
  await expect(fieldDialog).toBeHidden();
  await expect(fields.getByRole('row', { name: /Rating/ })).toHaveCount(0);
  expect((await (await request.get(`/api/schemas/${name}`)).json()).fields).toHaveLength(3);

  // Delete the object, which needs its name typed.
  await page.getByRole('button', { name: 'Delete object' }).click();
  const objectDialog = page.getByRole('dialog', { name: `Delete the object "${label}"?` });
  const confirm = objectDialog.getByRole('button', { name: 'Delete' });
  await expect(confirm).toBeDisabled();
  await objectDialog.getByLabel(`Type "${name}" to confirm`).fill(name);
  await confirm.click();

  await expect(page).toHaveURL('/objects');
  await expect(page.getByText(`Object "${label}" deleted.`)).toBeVisible();
  await expect(page.getByRole('link', { name: label })).toHaveCount(0);
  expect((await request.get(`/api/schemas/${name}`)).status()).toBe(404);
});

test('shows problems next to their inputs and sends nothing until they are fixed', async ({
  page,
}) => {
  await page.goto('/objects/new');
  await page.getByRole('button', { name: 'Create object' }).click();

  const objectName = page.getByLabel('Object name');
  await expect(objectName).toBeFocused();
  await expect(objectName).toHaveAccessibleDescription('Enter a name');
  await expect(page).toHaveURL('/objects/new');
  await expectNoAccessibilityViolations(page);
});

test('defines choice and multiple-choice fields with their own options, and a checkbox', async ({
  page,
  request,
}) => {
  const suffix = uniqueSuffix();
  const name = `review_${suffix}`;

  await page.goto('/objects/new');
  await page.getByLabel('Object label').fill(`Review ${suffix}`);

  const first = page.getByRole('group', { name: 'Field 1' });
  await first.getByLabel('Label').fill('Approved');
  await first.getByLabel('Type').selectOption({ label: 'Choice' });
  const options = first.getByRole('group', { name: 'Options' });
  await options.getByRole('group', { name: 'Option 1' }).getByLabel('Option label').fill('Yes');
  await options.getByRole('group', { name: 'Option 2' }).getByLabel('Option label').fill('No');
  await options.getByRole('button', { name: 'Add option' }).click();
  const third = options.getByRole('group', { name: 'Option 3' });
  await third.getByLabel('Option label').fill('Not yet');
  await third.getByLabel('Option value').fill('pending');

  await page.getByRole('button', { name: 'Add another field' }).click();
  const second = page.getByRole('group', { name: 'Field 2' });
  await second.getByLabel('Label').fill('Reviewed');
  await second.getByLabel('Type').selectOption({ label: 'Checkbox' });
  await second.getByLabel('Required').check();

  await page.getByRole('button', { name: 'Add another field' }).click();
  const regionsField = page.getByRole('group', { name: 'Field 3' });
  await regionsField.getByLabel('Label').fill('Regions');
  await regionsField.getByLabel('Type').selectOption({ label: 'Multiple choice' });
  const regions = regionsField.getByRole('group', { name: 'Options' });
  await regions.getByRole('group', { name: 'Option 1' }).getByLabel('Option label').fill('Europe');
  await regions.getByRole('group', { name: 'Option 2' }).getByLabel('Option label').fill('Asia');

  await page.getByRole('button', { name: 'Create object' }).click();
  await expect(page).toHaveURL(`/objects/${name}`);
  const fields = page.getByRole('table', { name: 'Fields' });
  await expect(fields.getByRole('cell', { name: 'Choice: Yes, No, Not yet' })).toBeVisible();
  await expect(fields.getByRole('cell', { name: 'Checkbox' })).toBeVisible();

  const schema = await (await request.get(`/api/schemas/${name}`)).json();
  expect(schema.fields).toEqual([
    {
      name: 'approved',
      label: 'Approved',
      type: 'choice',
      required: false,
      options: [
        { value: 'yes', label: 'Yes' },
        { value: 'no', label: 'No' },
        { value: 'pending', label: 'Not yet' },
      ],
    },
    { name: 'reviewed', label: 'Reviewed', type: 'boolean', required: true },
    {
      name: 'regions',
      label: 'Regions',
      type: 'multi_choice',
      required: false,
      options: [
        { value: 'europe', label: 'Europe' },
        { value: 'asia', label: 'Asia' },
      ],
    },
  ]);
  await expect(fields.getByRole('cell', { name: 'Multiple choice: Europe, Asia' })).toBeVisible();
});
