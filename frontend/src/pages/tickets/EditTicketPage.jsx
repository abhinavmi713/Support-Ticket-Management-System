import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ticketsApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../../components/ui/PageHeader';
import { ErrorState, Spinner } from '../../components/ui/Feedback';
import { TicketForm } from '../../components/tickets/TicketForm';

export default function EditTicketPage() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: ticket, isLoading, error, refetch } = useQuery({
    queryKey: ['tickets', id],
    queryFn: () => ticketsApi.get(id),
  });

  if (isLoading) return <Spinner />;
  if (error) return <ErrorState error={error} onRetry={refetch} title="Could not load ticket" />;

  const editable = isAdmin ? ticket.status !== 'closed' : ticket.status === 'open';
  if (!editable) return <Navigate to={`/tickets/${id}`} replace />;

  const handleSubmit = async (values) => {
    try {
      const updated = await ticketsApi.update(id, values);
      queryClient.setQueryData(['tickets', id], updated);
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      toast.success('Ticket updated');
      navigate(`/tickets/${id}`);
    } catch (err) {
      toast.error(err.message);
      throw err;
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={`Edit ${ticket.ticketNumber}`} description="Update the details of your ticket." />
      <div className="card p-5 sm:p-6">
        <TicketForm
          initialValues={ticket}
          submitLabel="Save changes"
          onSubmit={handleSubmit}
          onCancel={() => navigate(`/tickets/${id}`)}
        />
      </div>
    </div>
  );
}
