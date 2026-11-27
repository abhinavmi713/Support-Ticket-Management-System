import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Plus, SearchX, Ticket } from 'lucide-react';
import { ticketsApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { useTicketQueryParams } from '../../hooks/useTicketQueryParams';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button, LinkButton } from '../../components/ui/Button';
import { EmptyState, ErrorState } from '../../components/ui/Feedback';
import { Pagination } from '../../components/ui/Pagination';
import { TicketFilters } from '../../components/tickets/TicketFilters';
import { TicketTable, TicketTableSkeleton } from '../../components/tickets/TicketTable';

export default function TicketsPage() {
  const { isAdmin } = useAuth();
  const { filters, setFilters, resetFilters, apiParams, activeCount } = useTicketQueryParams();

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['tickets', 'list', apiParams],
    queryFn: () => ticketsApi.list(apiParams),
    placeholderData: keepPreviousData,
  });

  const newTicketButton = (
    <LinkButton to="/tickets/new">
      <Plus className="h-4 w-4" /> New ticket
    </LinkButton>
  );

  let content;
  if (isLoading) content = <TicketTableSkeleton />;
  else if (error) content = <ErrorState error={error} onRetry={refetch} />;
  else if (data.items.length === 0) {
    content =
      activeCount > 0 ? (
        <EmptyState
          icon={SearchX}
          title="No tickets match your filters"
          description="Try adjusting your search or clearing filters."
          action={<Button variant="secondary" onClick={resetFilters}>Clear filters</Button>}
        />
      ) : (
        <EmptyState
          icon={Ticket}
          title={isAdmin ? 'No tickets yet' : "You haven't raised any tickets"}
          description={isAdmin ? 'New tickets from users will appear here.' : 'Need help? Create your first support ticket.'}
          action={!isAdmin && newTicketButton}
        />
      );
  } else {
    content = (
      <div className={isFetching ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
        <TicketTable tickets={data.items} showRequester={isAdmin} />
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title={isAdmin ? 'All tickets' : 'My tickets'}
        description={isAdmin ? 'Review, prioritize and resolve tickets from every user.' : 'Track the status of your support requests.'}
        actions={!isAdmin && newTicketButton}
      />
      <div className="card overflow-hidden">
        <TicketFilters
          filters={filters}
          setFilters={setFilters}
          resetFilters={resetFilters}
          activeCount={activeCount}
          isAdmin={isAdmin}
        />
        {content}
        {data && <Pagination meta={data.meta} onPageChange={(page) => setFilters({ page: String(page) })} />}
      </div>
    </>
  );
}
