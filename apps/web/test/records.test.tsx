import type { ObjectSchema } from '@kaashi/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { fakeApi, renderApp } from './helpers';

const request: ObjectSchema = {
  formatVersion: 1,
  name: 'request',
  label: 'Request',
  fields: [
    { name: 'title', label: 'Title', type: 'text', required: true },
    { name: 'amount', label: 'Amount', type: 'number', required: false },
    { name: 'needed_by', label: 'Needed by', type: 'date', required: false },
    { name: 'urgent', label: 'Urgent', type: 'boolean', required: false },
    { name: 'terms', label: 'I accept the terms', type: 'boolean', required: true },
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
};

const ID = '00000000-0000-7000-8000-000000000001';

async function createdRequest() {
  const api = fakeApi([request]);
  api.records.set(
    'request',
    new Map([
      [
        ID,
        {
          id: ID,
          created_at: '2026-12-28T09:00:00.000Z',
          updated_at: '2026-12-28T09:00:00.000Z',
          title: 'Chairs',
          amount: 4,
          needed_by: '2027-01-31',
          urgent: false,
          terms: true,
          decision: null,
        },
      ],
    ]),
  );
  return api;
}

describe('new record form', () => {
  it('renders an input for each field type, with required fields marked', async () => {
    fakeApi([request]);
    renderApp('/data/request/new');

    expect(await screen.findByRole('heading', { level: 1, name: 'New Request' })).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Title' })).toBeRequired();
    expect(screen.getByRole('textbox', { name: 'Amount' })).toHaveAttribute('inputmode', 'decimal');
    expect(screen.getByLabelText('Needed by')).toHaveAttribute('type', 'date');
    expect(screen.getByRole('checkbox', { name: 'Urgent' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: /I accept the terms/ })).toBeRequired();
    const decision = screen.getByRole('combobox', { name: 'Decision' });
    expect(
      within(decision)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['None', 'Yes', 'No', 'Needs review']);
  });

  it('creates a record and opens it', async () => {
    const user = userEvent.setup();
    const api = fakeApi([request]);
    const { router } = renderApp('/data/request/new');

    await user.type(await screen.findByRole('textbox', { name: 'Title' }), 'Chairs');
    await user.type(screen.getByRole('textbox', { name: 'Amount' }), '12.5');
    await user.type(screen.getByLabelText('Needed by'), '2027-01-31');
    await user.click(screen.getByRole('checkbox', { name: /I accept the terms/ }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Decision' }), 'Needs review');
    await user.click(screen.getByRole('button', { name: 'Create Request' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(`/data/request/${ID}`));
    expect(api.bodies.get('POST /api/data/request')).toEqual({
      title: 'Chairs',
      amount: 12.5,
      needed_by: '2027-01-31',
      urgent: false,
      terms: true,
      decision: 'needs_review',
    });
    expect(await screen.findByText('Request created.')).toBeVisible();
    expect(screen.getByRole('heading', { level: 1, name: 'Edit Request' })).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Chairs');
  });

  it('shows each problem at its input and sends nothing', async () => {
    const user = userEvent.setup();
    const api = fakeApi([request]);
    renderApp('/data/request/new');

    await user.type(await screen.findByRole('textbox', { name: 'Amount' }), '12,5');
    await user.click(screen.getByRole('button', { name: 'Create Request' }));

    const title = screen.getByRole('textbox', { name: 'Title' });
    expect(title).toHaveAccessibleDescription('Is required');
    expect(title).toHaveFocus();
    expect(screen.getByRole('textbox', { name: 'Amount' })).toHaveAccessibleDescription(
      'Enter a number, such as 12 or 12.5',
    );
    expect(
      screen.getByRole('checkbox', { name: /I accept the terms/ }),
    ).toHaveAccessibleDescription('This must be checked');
    expect(api.calls).not.toContain('POST /api/data/request');
  });

  it('says when the object does not exist', async () => {
    fakeApi();
    renderApp('/data/nothing/new');

    expect(await screen.findByRole('heading', { name: 'Object not found' })).toBeVisible();
  });
});

describe('editing a record', () => {
  it('fills the form from the record and saves changes', async () => {
    const user = userEvent.setup();
    const api = await createdRequest();
    renderApp(`/data/request/${ID}`);

    const amount = await screen.findByRole('textbox', { name: 'Amount' });
    expect(amount).toHaveValue('4');
    expect(screen.getByLabelText('Needed by')).toHaveValue('2027-01-31');
    expect(screen.getByRole('checkbox', { name: /I accept the terms/ })).toBeChecked();
    expect(screen.getByText(/^Created .* · Last saved /)).toBeVisible();

    await user.clear(amount);
    await user.type(amount, '6');
    await user.click(screen.getByRole('checkbox', { name: 'Urgent' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Decision' }), 'Yes');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Saved.')).toBeVisible();
    expect(api.bodies.get(`PUT /api/data/request/${ID}`)).toEqual({
      title: 'Chairs',
      amount: 6,
      needed_by: '2027-01-31',
      urgent: true,
      terms: true,
      decision: 'yes',
    });
    expect(api.records.get('request')?.get(ID)).toMatchObject({ amount: 6, decision: 'yes' });
  });

  it('shows problems the server reports at their inputs', async () => {
    const user = userEvent.setup();
    const api = await createdRequest();
    api.respond(`PUT /api/data/request/${ID}`, () =>
      Response.json(
        {
          type: 'https://kaashi.dev/problems/validation-failed',
          title: 'Validation failed',
          status: 400,
          issues: [{ path: 'title', message: 'is already used' }],
        },
        { status: 400 },
      ),
    );
    renderApp(`/data/request/${ID}`);

    await user.click(await screen.findByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Is already used')).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveAttribute('aria-invalid', 'true');
  });

  it('says when the record does not exist', async () => {
    fakeApi([request]);
    renderApp(`/data/request/${ID}`);

    expect(await screen.findByRole('heading', { name: 'Record not found' })).toBeVisible();
  });
});

describe('leaving with unsaved changes', () => {
  it('asks first, and stays when asked to', async () => {
    const user = userEvent.setup();
    await createdRequest();
    const { router } = renderApp(`/data/request/${ID}`);

    await user.type(await screen.findByRole('textbox', { name: 'Title' }), ' and tables');
    await user.click(screen.getByRole('link', { name: 'Close' }));

    const dialog = await screen.findByRole('dialog', { name: 'Leave without saving?' });
    await user.click(within(dialog).getByRole('button', { name: 'Stay' }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe(`/data/request/${ID}`);
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Chairs and tables');

    await user.click(screen.getByRole('link', { name: 'Close' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Leave' }),
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/objects/request'));
  });

  it('leaves without asking when nothing changed', async () => {
    const user = userEvent.setup();
    await createdRequest();
    const { router } = renderApp(`/data/request/${ID}`);

    await user.click(await screen.findByRole('link', { name: 'Close' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/objects/request'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('multiple choice on the form', () => {
  const survey: ObjectSchema = {
    formatVersion: 1,
    name: 'survey',
    label: 'Survey',
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: false },
      {
        name: 'departments',
        label: 'Departments',
        type: 'multi_choice',
        required: true,
        options: [
          { value: 'it', label: 'IT' },
          { value: 'finance', label: 'Finance' },
          { value: 'sales', label: 'Sales' },
        ],
      },
    ],
  };

  it('shows a checkbox per option and saves the chosen values in option order', async () => {
    const user = userEvent.setup();
    const api = fakeApi([survey]);
    renderApp('/data/survey/new');

    const group = await screen.findByRole('group', { name: /Departments/ });
    expect(within(group).getAllByRole('checkbox')).toHaveLength(3);
    await user.click(within(group).getByRole('checkbox', { name: 'Sales' }));
    await user.click(within(group).getByRole('checkbox', { name: 'IT' }));
    await user.click(screen.getByRole('button', { name: 'Create Survey' }));

    expect(await screen.findByText('Survey created.')).toBeVisible();
    expect(api.bodies.get('POST /api/data/survey')).toEqual({
      title: null,
      departments: ['it', 'sales'],
    });
    const saved = screen.getByRole('group', { name: /Departments/ });
    expect(within(saved).getByRole('checkbox', { name: 'IT' })).toBeChecked();
    expect(within(saved).getByRole('checkbox', { name: 'Finance' })).not.toBeChecked();
  });

  it('requires at least one option for a required multiple choice', async () => {
    const user = userEvent.setup();
    const api = fakeApi([survey]);
    renderApp('/data/survey/new');

    await user.click(await screen.findByRole('button', { name: 'Create Survey' }));

    const group = screen.getByRole('group', { name: /Departments/ });
    expect(group).toHaveAccessibleDescription('Must have at least one option chosen');
    expect(within(group).getByRole('checkbox', { name: 'IT' })).toHaveFocus();
    expect(api.calls).not.toContain('POST /api/data/survey');
  });
});
