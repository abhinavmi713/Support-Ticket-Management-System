import { useNavigate } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';
import { timeAgo } from '../../lib/format';
import { CategoryBadge, PriorityBadge, StatusBadge } from '../ui/Badges';
import { Avatar, Skeleton } from '../ui/Feedback';

export function TicketTableSkeleton({ rows = 5 }) {
  return (
    <div className="divide-y divide-slate-100">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4 px-6 py-4">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-4 w-2/3" />
          </div>
          <Skeleton className="hidden h-5 w-20 rounded-full sm:block" />
          <Skeleton className="hidden h-5 w-16 rounded-full sm:block" />
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

export function TicketTable({ tickets, showRequester }) {
  const navigate = useNavigate();
  const open = (id) => navigate(`/tickets/${id}`);

  return (
    <>
      <div className="hidden overflow-x-auto xl:block">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50/60">
            <tr className="text-left text-xs font-medium uppercase tracking-wide text-slate-500">
              <th className="px-6 py-3">Ticket</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3">Priority</th>
              <th className="px-3 py-3">Category</th>
              {showRequester && <th className="px-3 py-3">Requester</th>}
              {showRequester && <th className="px-3 py-3">Assignee</th>}
              <th className="px-6 py-3 text-right">Updated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {tickets.map((ticket) => (
              <tr
                key={ticket._id}
                onClick={() => open(ticket._id)}
                onKeyDown={(event) => event.key === 'Enter' && open(ticket._id)}
                tabIndex={0}
                className="cursor-pointer transition hover:bg-slate-50 focus:bg-slate-50 focus:outline-none"
              >
                <td className="max-w-md px-6 py-4">
                  <p className="text-xs font-medium text-slate-400">{ticket.ticketNumber}</p>
                  <p className="mt-0.5 truncate font-medium text-slate-900">{ticket.title}</p>
                </td>
                <td className="px-3 py-4"><StatusBadge status={ticket.status} /></td>
                <td className="px-3 py-4"><PriorityBadge priority={ticket.priority} /></td>
                <td className="px-3 py-4"><CategoryBadge category={ticket.category} /></td>
                {showRequester && (
                  <td className="px-3 py-4">
                    <div className="flex items-center gap-2">
                      <Avatar name={ticket.createdBy?.name} size="sm" />
                      <span className="truncate text-slate-700">{ticket.createdBy?.name ?? 'Deleted user'}</span>
                    </div>
                  </td>
                )}
                {showRequester && (
                  <td className="px-3 py-4 text-slate-600">
                    {ticket.assignedTo?.name ?? <span className="text-slate-400">Unassigned</span>}
                  </td>
                )}
                <td className="whitespace-nowrap px-6 py-4 text-right text-slate-500">
                  <div className="flex items-center justify-end gap-3">
                    {ticket.commentCount > 0 && (
                      <span className="flex items-center gap-1 text-xs text-slate-400" title={`${ticket.commentCount} comments`}>
                        <MessageSquare className="h-3.5 w-3.5" /> {ticket.commentCount}
                      </span>
                    )}
                    {timeAgo(ticket.updatedAt)}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-slate-100 xl:hidden">
        {tickets.map((ticket) => (
          <li key={ticket._id}>
            <button
              onClick={() => open(ticket._id)}
              className="flex w-full flex-col gap-2 px-4 py-4 text-left transition hover:bg-slate-50 sm:flex-row sm:items-center sm:gap-4 sm:px-6"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-400">
                  {ticket.ticketNumber} · {timeAgo(ticket.updatedAt)}
                </p>
                <p className="mt-0.5 truncate font-medium text-slate-900">{ticket.title}</p>
                {showRequester && (
                  <p className="mt-1 text-xs text-slate-500">
                    {ticket.createdBy?.name ?? 'Deleted user'}
                    {' · '}
                    {ticket.assignedTo ? `Assigned to ${ticket.assignedTo.name}` : 'Unassigned'}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                {ticket.commentCount > 0 && (
                  <span className="mr-1 flex items-center gap-1 text-xs text-slate-400">
                    <MessageSquare className="h-3.5 w-3.5" /> {ticket.commentCount}
                  </span>
                )}
                <span className="hidden sm:inline-flex"><CategoryBadge category={ticket.category} /></span>
                <PriorityBadge priority={ticket.priority} />
                <StatusBadge status={ticket.status} />
              </div>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
