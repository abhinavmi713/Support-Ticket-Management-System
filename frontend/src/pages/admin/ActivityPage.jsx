import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Activity } from 'lucide-react';
import { adminApi } from '../../api/endpoints';
import { PageHeader } from '../../components/ui/PageHeader';
import { Select } from '../../components/ui/FormField';
import { EmptyState, ErrorState, Spinner } from '../../components/ui/Feedback';
import { Pagination } from '../../components/ui/Pagination';
import { ActivityItem } from '../../components/tickets/ActivityTimeline';

const EVENT_OPTIONS = [
  { value: 'ticket.created', label: 'Ticket created' },
  { value: 'ticket.updated', label: 'Ticket updated' },
  { value: 'ticket.status_changed', label: 'Status changed' },
  { value: 'ticket.resolved', label: 'Ticket resolved' },
  { value: 'ticket.assigned', label: 'Ticket assigned' },
  { value: 'ticket.deleted', label: 'Ticket deleted' },
  { value: 'comment.added', label: 'Comment added' },
];

export default function ActivityPage() {
  const [event, setEvent] = useState('');
  const [page, setPage] = useState(1);
  const params = { event, page, limit: 20 };

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'activity', params],
    queryFn: () => adminApi.activity(params),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Activity log"
        description="An audit trail of every event across the help desk."
        actions={
          <div className="w-52">
            <Select
              aria-label="Filter by event"
              value={event}
              onChange={(e) => {
                setEvent(e.target.value);
                setPage(1);
              }}
              options={EVENT_OPTIONS}
              placeholder="All events"
            />
          </div>
        }
      />
      <div className="card overflow-hidden">
        {isLoading ? (
          <Spinner />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : data.items.length === 0 ? (
          <EmptyState icon={Activity} title="No activity recorded" />
        ) : (
          <ol className="px-5 py-5 sm:px-6">
            {data.items.map((entry) => (
              <ActivityItem key={entry._id} entry={entry} showTicket />
            ))}
          </ol>
        )}
        {data && <Pagination meta={data.meta} onPageChange={setPage} />}
      </div>
    </>
  );
}
