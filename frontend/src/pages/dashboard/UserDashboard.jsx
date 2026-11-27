import { CircleCheck, Clock, Inbox, Plus, Ticket } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../../components/ui/PageHeader';
import { LinkButton } from '../../components/ui/Button';
import { StatCard } from '../../components/dashboard/StatCard';
import { ChartCard, StatusDonut } from '../../components/dashboard/Charts';
import { RecentTickets } from '../../components/dashboard/RecentTickets';

export default function UserDashboard({ stats }) {
  const { user } = useAuth();
  const { byStatus } = stats;
  const newTicket = (
    <LinkButton to="/tickets/new">
      <Plus className="h-4 w-4" /> New ticket
    </LinkButton>
  );

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title={`Hi ${user.name.split(' ')[0]}, how can we help?`}
        description="An overview of your support requests."
        actions={newTicket}
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Total tickets" value={stats.total} icon={Ticket} tone="brand" />
        <StatCard label="Open" value={byStatus.open} icon={Inbox} tone="sky" hint="Waiting for support" />
        <StatCard label="In progress" value={byStatus.in_progress} icon={Clock} tone="amber" hint="Being worked on" />
        <StatCard label="Resolved" value={byStatus.resolved + byStatus.closed} icon={CircleCheck} tone="emerald" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RecentTickets tickets={stats.recentTickets} emptyAction={newTicket} />
        </div>
        <ChartCard title="Your tickets by status">
          <StatusDonut counts={byStatus} />
        </ChartCard>
      </div>

      <section className="card flex flex-col items-start gap-4 bg-gradient-to-br from-brand-600 to-brand-800 p-6 text-white sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold">Need help with something new?</h2>
          <p className="mt-1 text-sm text-brand-100">Our team usually responds within one business day.</p>
        </div>
        <LinkButton to="/tickets/new" variant="secondary">
          Raise a ticket
        </LinkButton>
      </section>
    </div>
  );
}
