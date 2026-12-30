import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { fakeApi, problem, renderApp, vendor } from './helpers';

describe('layout', () => {
  it('redirects / to the objects page and shows the API status', async () => {
    fakeApi();
    const { router } = renderApp('/');

    expect(await screen.findByRole('heading', { level: 1, name: 'Objects' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/objects');
    expect(await screen.findByText('Connected')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute(
      'href',
      '#main',
    );
  });

  it('shows Not reachable when the health check fails', async () => {
    const api = fakeApi();
    api.respond('GET /api/health', () => new Response(null, { status: 503 }));
    renderApp('/objects');

    expect(await screen.findByText('Not reachable')).toBeInTheDocument();
  });

  it('shows a not-found page for an unknown address', async () => {
    fakeApi();
    renderApp('/nowhere');

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });
});

describe('objects page', () => {
  it('lists the objects with links to them', async () => {
    fakeApi([vendor]);
    renderApp('/objects');

    const table = await screen.findByRole('table', { name: 'Objects' });
    const link = within(table).getByRole('link', { name: 'Vendor' });
    expect(link).toHaveAttribute('href', '/objects/vendor');
    expect(within(table).getByText('2')).toBeInTheDocument();
  });

  it('says when there are no objects yet', async () => {
    fakeApi();
    renderApp('/objects');

    expect(await screen.findByText(/No objects yet/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'New object' })).toHaveAttribute(
      'href',
      '/objects/new',
    );
  });

  it('shows an error when the objects cannot be loaded', async () => {
    const api = fakeApi();
    api.respond('GET /api/schemas', () => problem(500, 'internal', 'Database unavailable'));
    renderApp('/objects');

    expect(
      await screen.findByText(/Could not load the objects: Database unavailable/),
    ).toBeInTheDocument();
  });
});

describe('new object page', () => {
  it('creates an object with two fields, filling in names from labels', async () => {
    const user = userEvent.setup();
    const api = fakeApi();
    const { router } = renderApp('/objects/new');

    await user.type(await screen.findByLabelText('Object label'), 'Purchase order');
    expect(screen.getByLabelText('Object name')).toHaveValue('purchase_order');

    const first = screen.getByRole('group', { name: 'Field 1' });
    await user.type(within(first).getByLabelText('Label'), 'Order number');
    await user.click(within(first).getByLabelText('Required'));

    await user.click(screen.getByRole('button', { name: 'Add another field' }));
    const second = screen.getByRole('group', { name: 'Field 2' });
    expect(within(second).getByLabelText('Label')).toHaveFocus();
    await user.type(within(second).getByLabelText('Label'), 'Due');
    await user.clear(within(second).getByLabelText('Name'));
    await user.type(within(second).getByLabelText('Name'), 'due_on');
    await user.selectOptions(within(second).getByLabelText('Type'), 'Date');

    await user.click(screen.getByRole('button', { name: 'Create object' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/objects/purchase_order'));
    expect(api.bodies.get('POST /api/schemas')).toEqual({
      formatVersion: 1,
      name: 'purchase_order',
      label: 'Purchase order',
      fields: [
        { name: 'order_number', label: 'Order number', type: 'text', required: true },
        { name: 'due_on', label: 'Due', type: 'date', required: false },
      ],
    });
    expect(await screen.findByText('Object "Purchase order" created.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Purchase order' })).toBeInTheDocument();
  });

  it('shows problems next to their inputs without calling the API', async () => {
    const user = userEvent.setup();
    const api = fakeApi();
    renderApp('/objects/new');

    await user.type(await screen.findByLabelText('Object label'), 'Vendor');
    await user.click(screen.getByRole('button', { name: 'Add another field' }));
    for (const group of screen.getAllByRole('group')) {
      await user.type(within(group).getByLabelText('Label'), 'Name');
    }
    await user.click(screen.getByRole('button', { name: 'Create object' }));

    const second = screen.getByRole('group', { name: 'Field 2' });
    const name = within(second).getByLabelText('Name');
    expect(name).toHaveAccessibleDescription(
      'Duplicate field name "name" (already used by field 1)',
    );
    expect(name).toHaveFocus();
    expect(api.calls).not.toContain('POST /api/schemas');
  });

  it('asks for a name when the label gives none', async () => {
    const user = userEvent.setup();
    fakeApi();
    renderApp('/objects/new');

    await user.click(await screen.findByRole('button', { name: 'Create object' }));

    expect(screen.getByLabelText('Object name')).toHaveAccessibleDescription('Enter a name');
  });

  it('shows the server problem when the name is taken', async () => {
    const user = userEvent.setup();
    fakeApi([vendor]);
    renderApp('/objects/new');

    await user.type(await screen.findByLabelText('Object label'), 'Vendor');
    await user.type(screen.getByLabelText('Label'), 'Name');
    await user.click(screen.getByRole('button', { name: 'Create object' }));

    expect(await screen.findByText('An object named "vendor" already exists.')).toBeInTheDocument();
    expect(screen.getByLabelText('Object name')).toHaveAttribute('aria-invalid', 'true');
  });

  it('removes a field row, but never the last one', async () => {
    const user = userEvent.setup();
    fakeApi();
    renderApp('/objects/new');

    const remove = await screen.findByRole('button', { name: 'Remove field 1' });
    expect(remove).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Add another field' }));
    await user.click(screen.getByRole('button', { name: 'Remove field 2' }));
    expect(screen.getAllByRole('group')).toHaveLength(1);
  });
});

describe('object page', () => {
  it('shows the fields of the object', async () => {
    fakeApi([vendor]);
    renderApp('/objects/vendor');

    expect(await screen.findByRole('heading', { level: 1, name: 'Vendor' })).toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'Fields' });
    const rows = within(table).getAllByRole('row');
    expect(rows.map((row) => row.textContent)).toEqual([
      'LabelNameTypeRequiredActions',
      'NamenameTextYes',
      'RatingratingNumberNo',
    ]);
  });

  it('says when the object does not exist', async () => {
    fakeApi();
    renderApp('/objects/nothing');

    expect(await screen.findByRole('heading', { name: 'Object not found' })).toBeInTheDocument();
  });

  it('adds a field', async () => {
    const user = userEvent.setup();
    const api = fakeApi([vendor]);
    renderApp('/objects/vendor');

    const form = await screen.findByRole('form', { name: 'Add a field' });
    await user.type(within(form).getByLabelText('Label'), 'Since');
    await user.selectOptions(within(form).getByLabelText('Type'), 'Date');
    await user.click(within(form).getByRole('button', { name: 'Add field' }));

    expect(await screen.findByText('Field "Since" added.')).toBeInTheDocument();
    expect(api.bodies.get('POST /api/schemas/vendor/fields')).toEqual({
      name: 'since',
      label: 'Since',
      type: 'date',
      required: false,
    });
    expect(await screen.findByRole('cell', { name: 'since' })).toBeInTheDocument();
    expect(within(form).getByLabelText('Label')).toHaveValue('');
  });

  it('refuses a field name the object already has', async () => {
    const user = userEvent.setup();
    const api = fakeApi([vendor]);
    renderApp('/objects/vendor');

    const form = await screen.findByRole('form', { name: 'Add a field' });
    await user.type(within(form).getByLabelText('Label'), 'Rating');
    await user.click(within(form).getByRole('button', { name: 'Add field' }));

    expect(within(form).getByLabelText('Name')).toHaveAccessibleDescription(
      'This object already has a field named "rating"',
    );
    expect(api.calls).not.toContain('POST /api/schemas/vendor/fields');
  });

  it('deletes a field after confirming', async () => {
    const user = userEvent.setup();
    const api = fakeApi([vendor]);
    renderApp('/objects/vendor');

    await user.click(await screen.findByRole('button', { name: 'Delete field Rating' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete the field "Rating"?' });
    expect(dialog).toHaveAccessibleDescription(/permanently deletes the field/);
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() =>
      expect(screen.queryByRole('cell', { name: 'rating' })).not.toBeInTheDocument(),
    );
    expect(api.calls).toContain('DELETE /api/schemas/vendor/fields/rating');
  });

  it('does not delete a field when cancelled', async () => {
    const user = userEvent.setup();
    const api = fakeApi([vendor]);
    renderApp('/objects/vendor');

    await user.click(await screen.findByRole('button', { name: 'Delete field Rating' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(api.calls.some((call) => call.startsWith('DELETE'))).toBe(false);
  });

  it('cannot delete the last field', async () => {
    fakeApi([{ ...vendor, fields: vendor.fields.slice(0, 1) }]);
    renderApp('/objects/vendor');

    expect(await screen.findByRole('button', { name: 'Delete field Name' })).toBeDisabled();
    expect(screen.getByText(/its last field cannot be deleted/)).toBeInTheDocument();
  });

  it('deletes the object only after its name is typed', async () => {
    const user = userEvent.setup();
    const api = fakeApi([vendor]);
    const { router } = renderApp('/objects/vendor');

    await user.click(await screen.findByRole('button', { name: 'Delete object' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete the object "Vendor"?' });
    const confirm = within(dialog).getByRole('button', { name: 'Delete' });
    expect(confirm).toBeDisabled();

    await user.type(within(dialog).getByLabelText('Type "vendor" to confirm'), 'vendo');
    expect(confirm).toBeDisabled();
    await user.type(within(dialog).getByLabelText('Type "vendor" to confirm'), 'r');
    await user.click(confirm);

    await waitFor(() => expect(router.state.location.pathname).toBe('/objects'));
    expect(api.calls).toContain('DELETE /api/schemas/vendor');
    expect(await screen.findByText('Object "Vendor" deleted.')).toBeInTheDocument();
    expect(await screen.findByText(/No objects yet/)).toBeInTheDocument();
  });
});

describe('choice fields in the schema editor', () => {
  it('defines a choice field with its options, filling values in from labels', async () => {
    const user = userEvent.setup();
    const api = fakeApi();
    renderApp('/objects/new');

    await user.type(await screen.findByLabelText('Object label'), 'Review');
    const field = screen.getByRole('group', { name: 'Field 1' });
    await user.type(within(field).getByLabelText('Label'), 'Decision');
    await user.selectOptions(within(field).getByLabelText('Type'), 'Choice');

    const options = within(field).getByRole('group', { name: 'Options' });
    const first = within(options).getByRole('group', { name: 'Option 1' });
    const second = within(options).getByRole('group', { name: 'Option 2' });
    await user.type(within(first).getByLabelText('Option label'), 'Yes');
    await user.type(within(second).getByLabelText('Option label'), 'No');
    await user.click(within(options).getByRole('button', { name: 'Add option' }));
    const third = within(options).getByRole('group', { name: 'Option 3' });
    expect(within(third).getByLabelText('Option label')).toHaveFocus();
    await user.type(within(third).getByLabelText('Option label'), 'Needs review');
    expect(within(third).getByLabelText('Option value')).toHaveValue('needs_review');

    await user.click(screen.getByRole('button', { name: 'Create object' }));

    await waitFor(() =>
      expect(api.bodies.get('POST /api/schemas')).toEqual({
        formatVersion: 1,
        name: 'review',
        label: 'Review',
        fields: [
          {
            name: 'decision',
            label: 'Decision',
            type: 'choice',
            required: false,
            options: [
              { value: 'yes', label: 'Yes' },
              { value: 'no', label: 'No' },
              { value: 'needs_review', label: 'Needs review' },
            ],
          },
        ],
      }),
    );
  });

  it('shows option problems next to the option', async () => {
    const user = userEvent.setup();
    const api = fakeApi();
    renderApp('/objects/new');

    await user.type(await screen.findByLabelText('Object label'), 'Review');
    const field = screen.getByRole('group', { name: 'Field 1' });
    await user.type(within(field).getByLabelText('Label'), 'Decision');
    await user.selectOptions(within(field).getByLabelText('Type'), 'Choice');
    const options = within(field).getByRole('group', { name: 'Options' });
    for (const option of within(options).getAllByRole('group')) {
      await user.type(within(option).getByLabelText('Option label'), 'Yes');
    }
    await user.click(screen.getByRole('button', { name: 'Create object' }));

    const second = within(options).getByRole('group', { name: 'Option 2' });
    expect(within(second).getByLabelText('Option value')).toHaveAccessibleDescription(
      'Duplicate option value "yes" (already used by option 1)',
    );
    expect(api.calls).not.toContain('POST /api/schemas');
  });

  it('shows choice options and checkboxes on the object page, with a link to a new record', async () => {
    fakeApi([
      {
        formatVersion: 1,
        name: 'review',
        label: 'Review',
        fields: [
          {
            name: 'decision',
            label: 'Decision',
            type: 'choice',
            required: true,
            options: [
              { value: 'yes', label: 'Yes' },
              { value: 'no', label: 'No' },
            ],
          },
          { name: 'urgent', label: 'Urgent', type: 'boolean', required: false },
        ],
      },
    ]);
    renderApp('/objects/review');

    const table = await screen.findByRole('table', { name: 'Fields' });
    expect(within(table).getByRole('cell', { name: 'Choice: Yes, No' })).toBeVisible();
    expect(within(table).getByRole('cell', { name: 'Checkbox' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'New record' })).toHaveAttribute(
      'href',
      '/data/review/new',
    );
  });
});

describe('multiple choice in the schema editor', () => {
  it('defines a multiple-choice field with options', async () => {
    const user = userEvent.setup();
    const api = fakeApi();
    renderApp('/objects/new');

    await user.type(await screen.findByLabelText('Object label'), 'Survey');
    const field = screen.getByRole('group', { name: 'Field 1' });
    await user.type(within(field).getByLabelText('Label'), 'Departments');
    await user.selectOptions(within(field).getByLabelText('Type'), 'Multiple choice');
    const options = within(field).getByRole('group', { name: 'Options' });
    await user.type(
      within(within(options).getByRole('group', { name: 'Option 1' })).getByLabelText(
        'Option label',
      ),
      'IT',
    );
    await user.type(
      within(within(options).getByRole('group', { name: 'Option 2' })).getByLabelText(
        'Option label',
      ),
      'Finance',
    );
    await user.click(screen.getByRole('button', { name: 'Create object' }));

    await waitFor(() =>
      expect(api.bodies.get('POST /api/schemas')).toMatchObject({
        fields: [
          {
            name: 'departments',
            type: 'multi_choice',
            options: [
              { value: 'it', label: 'IT' },
              { value: 'finance', label: 'Finance' },
            ],
          },
        ],
      }),
    );
    expect(await screen.findByRole('cell', { name: 'Multiple choice: IT, Finance' })).toBeVisible();
  });
});
