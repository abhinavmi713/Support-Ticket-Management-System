import { Link } from 'react-router-dom';
import { Ticket } from 'lucide-react';
import { timeAgo } from '../../lib/format';
import { PriorityBadge, StatusBadge } from '../ui/Badges';
import { EmptyState } from '../ui/Feedback';

export function RecentTickets({ tickets, showRequester, emptyAction }) {
  return (
    <section className="card">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h2 className="text-sm font-semibold text-slate-900">Recently updated</h2>
        <Link to="/tickets" className="text-xs font-medium text-brand-600 hover:text-brand-700">
          View all
        </Link>
      </div>
      {tickets.length === 0 ? (
        <EmptyState icon={Ticket} title="No tickets yet" action={emptyAction} />
      ) : (
        <ul className="divide-y divide-slate-100">
          {tickets.map((ticket) => (
            <li key={ticket._id}>
              <Link to={`/tickets/${ticket._id}`} className="flex items-center gap-4 px-5 py-3.5 transition hover:bg-slate-50">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">{ticket.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {ticket.ticketNumber}
                    {showRequester && ticket.createdBy && ` · ${ticket.createdBy.name}`} · {timeAgo(ticket.updatedAt)}
                  </p>
                </div>
                <div className="hidden shrink-0 gap-1.5 sm:flex">
                  <PriorityBadge priority={ticket.priority} />
                  <StatusBadge status={ticket.status} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
