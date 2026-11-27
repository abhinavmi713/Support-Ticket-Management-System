import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { Bell, CheckCheck } from 'lucide-react';
import { notificationsApi } from '../api/endpoints';
import { formatDate, timeAgo } from '../lib/format';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorState, Spinner } from '../components/ui/Feedback';
import { Pagination } from '../components/ui/Pagination';

const TABS = [
  { value: false, label: 'All' },
  { value: true, label: 'Unread' },
];

export default function NotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const params = { unreadOnly, page, limit: 15 };

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['notifications', 'page', params],
    queryFn: () => notificationsApi.list(params),
    placeholderData: keepPreviousData,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['notifications'] });
  const markRead = useMutation({ mutationFn: notificationsApi.markRead, onSuccess: invalidate });
  const markAll = useMutation({ mutationFn: notificationsApi.markAllRead, onSuccess: invalidate });

  const open = (notification) => {
    if (!notification.read) markRead.mutate(notification._id);
    if (notification.ticket) navigate(`/tickets/${notification.ticket._id}`);
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Notifications"
        description="Updates about tickets you're involved with."
        actions={
          data?.meta.unreadCount > 0 && (
            <Button variant="secondary" size="sm" onClick={() => markAll.mutate()} loading={markAll.isPending}>
              <CheckCheck className="h-4 w-4" /> Mark all as read
            </Button>
          )
        }
      />
      <div className="card overflow-hidden">
        <div className="flex gap-1 border-b border-slate-100 px-4 pt-3" role="tablist">
          {TABS.map((tab) => (
            <button
              key={tab.label}
              role="tab"
              aria-selected={unreadOnly === tab.value}
              onClick={() => {
                setUnreadOnly(tab.value);
                setPage(1);
              }}
              className={clsx(
                '-mb-px border-b-2 px-3 pb-2.5 text-sm font-medium transition',
                unreadOnly === tab.value ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-700',
              )}
            >
              {tab.label}
              {tab.value && data?.meta.unreadCount > 0 && (
                <span className="ml-1.5 rounded-full bg-brand-100 px-1.5 py-0.5 text-[10px] text-brand-700">{data.meta.unreadCount}</span>
              )}
            </button>
          ))}
        </div>

        {isLoading ? (
          <Spinner />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={unreadOnly ? 'No unread notifications' : 'No notifications yet'}
            description="You'll be notified when there are updates to your tickets."
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.items.map((notification) => (
              <li key={notification._id}>
                <button
                  onClick={() => open(notification)}
                  className={clsx('flex w-full gap-4 px-5 py-4 text-left transition hover:bg-slate-50', !notification.read && 'bg-brand-50/40')}
                >
                  <span className={clsx('mt-2 h-2 w-2 shrink-0 rounded-full', notification.read ? 'bg-slate-200' : 'bg-brand-500')} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="text-sm font-medium text-slate-900">{notification.title}</span>
                      <time className="text-xs text-slate-400" title={formatDate(notification.createdAt, true)}>
                        {timeAgo(notification.createdAt)}
                      </time>
                    </span>
                    <span className="mt-1 block text-sm text-slate-600">{notification.message}</span>
                    {notification.ticket && (
                      <span className="mt-1.5 block text-xs text-slate-400">
                        {notification.ticket.ticketNumber} · {notification.ticket.title}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {data && <Pagination meta={data.meta} onPageChange={setPage} />}
      </div>
    </div>
  );
}
