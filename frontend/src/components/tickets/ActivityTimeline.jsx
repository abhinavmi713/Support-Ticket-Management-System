import { useQuery } from '@tanstack/react-query';
import { CircleCheck, CircleDot, History, MessageSquare, Pencil, Trash2, UserCheck } from 'lucide-react';
import { ticketsApi } from '../../api/endpoints';
import { formatDate, timeAgo } from '../../lib/format';
import { ErrorState, Skeleton } from '../ui/Feedback';

export const EVENT_ICONS = {
  'ticket.created': { icon: CircleDot, color: 'bg-sky-100 text-sky-600' },
  'ticket.updated': { icon: Pencil, color: 'bg-slate-100 text-slate-600' },
  'ticket.status_changed': { icon: History, color: 'bg-amber-100 text-amber-600' },
  'ticket.resolved': { icon: CircleCheck, color: 'bg-emerald-100 text-emerald-600' },
  'ticket.assigned': { icon: UserCheck, color: 'bg-violet-100 text-violet-600' },
  'ticket.deleted': { icon: Trash2, color: 'bg-red-100 text-red-600' },
  'comment.added': { icon: MessageSquare, color: 'bg-brand-100 text-brand-600' },
};

export function ActivityItem({ entry, showTicket }) {
  const { icon: Icon, color } = EVENT_ICONS[entry.event] ?? EVENT_ICONS['ticket.updated'];
  return (
    <li className="group relative flex gap-3 pb-5 last:pb-0">
      <span className="absolute left-3.5 top-8 -ml-px h-[calc(100%-2rem)] w-px bg-slate-200 group-last:hidden" aria-hidden="true" />
      <span className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${color}`}>
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-sm text-slate-700">
          <span className="font-medium text-slate-900">{entry.actor?.name ?? 'System'}</span> {entry.message}
          {showTicket && entry.ticketNumber && <span className="text-slate-400"> · {entry.ticketNumber}</span>}
        </p>
        <time className="text-xs text-slate-400" dateTime={entry.createdAt} title={formatDate(entry.createdAt, true)}>
          {timeAgo(entry.createdAt)}
        </time>
      </div>
    </li>
  );
}

export function ActivityTimeline({ ticketId }) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['tickets', ticketId, 'activity'],
    queryFn: () => ticketsApi.activity(ticketId),
  });

  return (
    <section className="card" aria-labelledby="activity-heading">
      <h2 id="activity-heading" className="border-b border-slate-100 px-5 py-4 text-sm font-semibold text-slate-900">
        Activity
      </h2>
      <div className="px-5 py-4">
        {isLoading ? (
          <div className="space-y-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex gap-3">
                <Skeleton className="h-7 w-7 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-3/4" />
                  <Skeleton className="h-3 w-16" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : data.length === 0 ? (
          <p className="text-sm text-slate-500">No activity yet.</p>
        ) : (
          <ol>
            {data.map((entry) => (
              <ActivityItem key={entry._id} entry={entry} />
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
