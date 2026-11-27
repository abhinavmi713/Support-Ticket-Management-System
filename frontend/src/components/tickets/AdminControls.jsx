import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { adminApi, ticketsApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { PRIORITIES, STATUS_MAP, STATUS_TRANSITIONS } from '../../lib/constants';
import { Select } from '../ui/FormField';
import { Button } from '../ui/Button';

export function AdminControls({ ticket }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: admins = [] } = useQuery({ queryKey: ['admins'], queryFn: adminApi.admins, staleTime: 60000 });

  const onSuccess = (updated, message) => {
    queryClient.setQueryData(['tickets', ticket._id], updated);
    queryClient.invalidateQueries({ queryKey: ['tickets'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    toast.success(message);
  };
  const onError = (error) => toast.error(error.message);

  const status = useMutation({
    mutationFn: (value) => ticketsApi.updateStatus(ticket._id, value),
    onSuccess: (data) => onSuccess(data, `Status changed to ${STATUS_MAP[data.status].label}`),
    onError,
  });
  const priority = useMutation({
    mutationFn: (value) => ticketsApi.update(ticket._id, { priority: value }),
    onSuccess: (data) => onSuccess(data, 'Priority updated'),
    onError,
  });
  const assign = useMutation({
    mutationFn: (value) => ticketsApi.assign(ticket._id, value || null),
    onSuccess: (data) => onSuccess(data, data.assignedTo ? `Assigned to ${data.assignedTo.name}` : 'Ticket unassigned'),
    onError,
  });

  const statusOptions = [ticket.status, ...STATUS_TRANSITIONS[ticket.status]].map((value) => ({
    value,
    label: STATUS_MAP[value].label,
  }));
  const busy = status.isPending || priority.isPending || assign.isPending;
  const assignedId = ticket.assignedTo?._id ?? '';

  return (
    <section className="card" aria-labelledby="manage-heading">
      <h2 id="manage-heading" className="border-b border-slate-100 px-5 py-4 text-sm font-semibold text-slate-900">
        Manage ticket
      </h2>
      <div className="space-y-4 px-5 py-4">
        <Select
          label="Status"
          value={ticket.status}
          disabled={busy}
          onChange={(event) => status.mutate(event.target.value)}
          options={statusOptions}
        />
        <Select
          label="Priority"
          value={ticket.priority}
          disabled={busy || ticket.status === 'closed'}
          onChange={(event) => priority.mutate(event.target.value)}
          options={PRIORITIES}
        />
        <Select
          label="Assignee"
          value={assignedId}
          disabled={busy}
          onChange={(event) => assign.mutate(event.target.value)}
          options={admins.map((admin) => ({ value: admin._id, label: admin.name }))}
          placeholder="Unassigned"
        />
        {String(assignedId) !== String(user._id) && (
          <Button variant="secondary" size="sm" className="w-full" disabled={busy} onClick={() => assign.mutate(user._id)}>
            Assign to me
          </Button>
        )}
        {ticket.status !== 'resolved' && ticket.status !== 'closed' && (
          <Button size="sm" className="w-full bg-emerald-600 hover:bg-emerald-700" disabled={busy} onClick={() => status.mutate('resolved')}>
            Mark as resolved
          </Button>
        )}
      </div>
    </section>
  );
}
