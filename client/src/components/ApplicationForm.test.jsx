import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import ApplicationForm from './ApplicationForm';

const renderForm = (props = {}) =>
  render(<ApplicationForm submitLabel="Save" onSubmit={vi.fn()} onCancel={vi.fn()} {...props} />);

describe('<ApplicationForm />', () => {
  it('shows validation errors and does not submit when required fields are empty', async () => {
    const onSubmit = vi.fn();
    renderForm({ onSubmit });

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(screen.getByText('Company is required')).toBeInTheDocument();
    expect(screen.getByLabelText('Company *')).toHaveAttribute('aria-invalid', 'true');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits the entered values', async () => {
    const onSubmit = vi.fn().mockResolvedValue();
    renderForm({ onSubmit });

    await userEvent.type(screen.getByLabelText('Company *'), 'Acme');
    await userEvent.type(screen.getByLabelText('Position *'), 'Engineer');
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'applied');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ company: 'Acme', position: 'Engineer', status: 'applied' }),
    );
  });

  it('shows server-side field errors returned by the API', async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValue(
        new ApiError(400, 'Validation failed', [{ field: 'position', message: 'Too long' }]),
      );
    renderForm({
      onSubmit,
      initialValues: { company: 'Acme', position: 'Engineer', statusHistory: [] },
    });

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Validation failed')).toBeInTheDocument();
    expect(screen.getByText('Too long')).toBeInTheDocument();
  });
});
