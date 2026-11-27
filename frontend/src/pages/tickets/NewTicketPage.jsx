import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ticketsApi } from '../../api/endpoints';
import { PageHeader } from '../../components/ui/PageHeader';
import { TicketForm } from '../../components/tickets/TicketForm';

export default function NewTicketPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const handleSubmit = async (values) => {
    try {
      const ticket = await ticketsApi.create(values);
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(`Ticket ${ticket.ticketNumber} created`);
      navigate(`/tickets/${ticket._id}`, { replace: true });
    } catch (error) {
      toast.error(error.message);
      throw error;
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Create a support ticket" description="Tell us what's going on and our team will get back to you." />
      <div className="card p-5 sm:p-6">
        <TicketForm submitLabel="Submit ticket" onSubmit={handleSubmit} onCancel={() => navigate(-1)} />
      </div>
    </div>
  );
}
