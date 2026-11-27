import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { TicketForm } from '../components/tickets/TicketForm';
import { PriorityBadge, StatusBadge } from '../components/ui/Badges';
import { Pagination } from '../components/ui/Pagination';
import { ApiRequestError } from '../api/client';
import { formatHours } from '../lib/format';

describe('TicketForm', () => {
  it('shows validation errors and does not submit invalid input', async () => {
    const onSubmit = vi.fn();
    render(<TicketForm submitLabel="Submit" onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('Subject'), 'Hi');
    await userEvent.click(screen.getByRole('button', { name: 'Submit' }));

    expect(screen.getByText('Title must be at least 5 characters')).toBeInTheDocument();
    expect(screen.getByText('Description must be at least 10 characters')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits trimmed values', async () => {
    const onSubmit = vi.fn().mockResolvedValue();
    render(<TicketForm submitLabel="Submit" onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('Subject'), '  Cannot log in  ');
    await userEvent.type(screen.getByLabelText('Description'), 'The login page shows a blank screen.');
    await userEvent.selectOptions(screen.getByLabelText('Priority'), 'urgent');
    await userEvent.click(screen.getByRole('button', { name: 'Submit' }));

    expect(onSubmit).toHaveBeenCalledWith({
      title: 'Cannot log in',
      description: 'The login page shows a blank screen.',
      category: 'general',
      priority: 'urgent',
    });
  });

  it('maps server-side field errors onto the form', async () => {
    const error = new ApiRequestError('Validation failed', {
      status: 422,
      details: [{ field: 'body.title', message: 'Title already taken' }],
    });
    render(<TicketForm submitLabel="Submit" onSubmit={vi.fn().mockRejectedValue(error)} />);

    await userEvent.type(screen.getByLabelText('Subject'), 'Valid subject');
    await userEvent.type(screen.getByLabelText('Description'), 'A long enough description');
    await userEvent.click(screen.getByRole('button', { name: 'Submit' }));

    expect(await screen.findByText('Title already taken')).toBeInTheDocument();
  });
});

describe('Badges', () => {
  it('renders human-readable labels', () => {
    render(
      <>
        <StatusBadge status="in_progress" />
        <PriorityBadge priority="urgent" />
      </>,
    );
    expect(screen.getByText('In Progress')).toBeInTheDocument();
    expect(screen.getByText('Urgent')).toBeInTheDocument();
  });
});

describe('Pagination', () => {
  it('disables navigation at the boundaries and reports page changes', async () => {
    const onPageChange = vi.fn();
    render(
      <MemoryRouter>
        <Pagination meta={{ page: 1, limit: 10, total: 25, totalPages: 3, hasPrevPage: false, hasNextPage: true }} onPageChange={onPageChange} />
      </MemoryRouter>,
    );
    expect(screen.getByLabelText('Previous page')).toBeDisabled();
    await userEvent.click(screen.getByLabelText('Next page'));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });
});

describe('formatHours', () => {
  it('chooses a sensible unit', () => {
    expect(formatHours(null)).toBe('-');
    expect(formatHours(0.5)).toBe('30m');
    expect(formatHours(5)).toBe('5.0h');
    expect(formatHours(72)).toBe('3.0d');
  });
});
