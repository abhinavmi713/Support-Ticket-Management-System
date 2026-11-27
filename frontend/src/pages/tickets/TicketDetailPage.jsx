import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ArrowLeft, FileQuestion, Pencil, Trash2 } from 'lucide-react';
import { ticketsApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../lib/format';
import { CategoryBadge, PriorityBadge, StatusBadge } from '../../components/ui/Badges';
import { Avatar, EmptyState, ErrorState, Skeleton } from '../../components/ui/Feedback';
import { Button, LinkButton } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/Modal';
import { CommentThread } from '../../components/tickets/CommentThread';
import { ActivityTimeline } from '../../components/tickets/ActivityTimeline';
import { AdminControls } from '../../components/tickets/AdminControls';

const STATUS_STEPS = ['open', 'in_progress', 'resolved', 'closed'];
const STEP_LABELS = { open: 'Submitted', in_progress: 'In progress', resolved: 'Resolved', closed: 'Closed' };

function StatusTracker({ status }) {
  const current = STATUS_STEPS.indexOf(status);
  return (
    <ol className="flex items-center" aria-label="Ticket progress">
      {STATUS_STEPS.map((step, index) => {
        const done = index <= current;
        return (
          <li key={step} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1.5">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold ${
                  done ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-400'
                }`}
                aria-current={index === current ? 'step' : undefined}
              >
                {index + 1}
              </span>
              <span className={`whitespace-nowrap text-[11px] ${done ? 'font-medium text-slate-700' : 'text-slate-400'}`}>
                {STEP_LABELS[step]}
              </span>
            </div>
            {index < STATUS_STEPS.length - 1 && (
              <span className={`mx-2 mb-5 h-0.5 flex-1 rounded ${index < current ? 'bg-brand-600' : 'bg-slate-200'}`} />
            )}
          </li>
        );
      })}
    </ol>
  );
}

function DetailRow({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="text-right text-sm text-slate-900">{children}</dd>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <div className="card space-y-4 p-6">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-7 w-2/3" />
          <Skeleton className="h-20 w-full" />
        </div>
        <div className="card h-48" />
      </div>
      <div className="card h-64" />
    </div>
  );
}

export default function TicketDetailPage() {
  const { id } = useParams();
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data: ticket, isLoading, error, refetch } = useQuery({
    queryKey: ['tickets', id],
    queryFn: () => ticketsApi.get(id),
  });

  const remove = useMutation({
    mutationFn: () => ticketsApi.remove(id),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['tickets', id] });
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Ticket deleted');
      navigate('/tickets', { replace: true });
    },
    onError: (err) => toast.error(err.message),
  });

  if (isLoading) return <DetailSkeleton />;
  if (error?.status === 404) {
    return (
      <div className="card">
        <EmptyState
          icon={FileQuestion}
          title="Ticket not found"
          description="This ticket doesn't exist or you don't have access to it."
          action={<LinkButton to="/tickets" variant="secondary">Back to tickets</LinkButton>}
        />
      </div>
    );
  }
  if (error) return <ErrorState error={error} onRetry={refetch} title="Could not load ticket" />;

  const isOwner = String(ticket.createdBy?._id) === String(user._id);
  const canEdit = isAdmin ? ticket.status !== 'closed' : isOwner && ticket.status === 'open';
  const canDelete = isAdmin || (isOwner && ticket.status === 'open');

  return (
    <div className="animate-fade-in">
      <Link to="/tickets" className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="h-4 w-4" /> Back to tickets
      </Link>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <article className="card p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-400">{ticket.ticketNumber}</p>
                <h1 className="mt-1 break-words text-xl font-semibold text-slate-900">{ticket.title}</h1>
                <div className="mt-3 flex flex-wrap gap-2">
                  <StatusBadge status={ticket.status} />
                  <PriorityBadge priority={ticket.priority} />
                  <CategoryBadge category={ticket.category} />
                </div>
              </div>
              {(canEdit || canDelete) && (
                <div className="flex shrink-0 gap-2">
                  {canEdit && (
                    <LinkButton to={`/tickets/${id}/edit`} variant="secondary" size="sm">
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </LinkButton>
                  )}
                  {canDelete && (
                    <Button variant="secondary" size="sm" className="text-red-600 hover:bg-red-50" onClick={() => setConfirmDelete(true)}>
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </Button>
                  )}
                </div>
              )}
            </div>
            <div className="mt-6 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">{ticket.description}</div>
            <div className="mt-6 border-t border-slate-100 pt-5">
              <StatusTracker status={ticket.status} />
            </div>
            {!isAdmin && ticket.status !== 'open' && (
              <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
                This ticket is being handled by our support team, so it can no longer be edited. Use the conversation below to add details.
              </p>
            )}
          </article>

          <CommentThread ticket={ticket} />
        </div>

        <aside className="space-y-6">
          {isAdmin && <AdminControls ticket={ticket} />}

          <section className="card px-5 py-2" aria-label="Ticket details">
            <dl className="divide-y divide-slate-100">
              <DetailRow label="Requester">
                <span className="inline-flex items-center gap-2">
                  <Avatar name={ticket.createdBy?.name} size="sm" />
                  {ticket.createdBy?.name ?? 'Deleted user'}
                </span>
              </DetailRow>
              {isAdmin && <DetailRow label="Email">{ticket.createdBy?.email}</DetailRow>}
              <DetailRow label="Assignee">{ticket.assignedTo?.name ?? <span className="text-slate-400">Unassigned</span>}</DetailRow>
              <DetailRow label="Created">{formatDate(ticket.createdAt, true)}</DetailRow>
              <DetailRow label="Last updated">{formatDate(ticket.updatedAt, true)}</DetailRow>
              {ticket.resolvedAt && <DetailRow label="Resolved">{formatDate(ticket.resolvedAt, true)}</DetailRow>}
              {ticket.closedAt && <DetailRow label="Closed">{formatDate(ticket.closedAt, true)}</DetailRow>}
            </dl>
          </section>

          <ActivityTimeline ticketId={id} />
        </aside>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => remove.mutate()}
        loading={remove.isPending}
        title="Delete ticket"
        confirmLabel="Delete ticket"
        message={`${ticket.ticketNumber} and all of its comments will be permanently deleted. This cannot be undone.`}
      />
    </div>
  );
}
