import { Link } from 'react-router-dom';
import { CircleCheck, Clock, Flame, Hourglass, Inbox, Ticket, UserX, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatHours } from '../../lib/format';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/dashboard/StatCard';
import { CategoryChart, ChartCard, PriorityChart, StatusDonut, TrendChart } from '../../components/dashboard/Charts';
import { RecentTickets } from '../../components/dashboard/RecentTickets';
import { ActivityItem } from '../../components/tickets/ActivityTimeline';

export default function AdminDashboard({ stats }) {
  const { user } = useAuth();
  const { byStatus } = stats;

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title={`Good to see you, ${user.name.split(' ')[0]}`}
        description="Here's what's happening across the help desk."
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Total tickets" value={stats.total} icon={Ticket} tone="brand" />
        <StatCard label="Open" value={byStatus.open} icon={Inbox} tone="sky" />
        <StatCard label="In progress" value={byStatus.in_progress} icon={Clock} tone="amber" />
        <StatCard label="Resolved / Closed" value={byStatus.resolved + byStatus.closed} icon={CircleCheck} tone="emerald" />
        <StatCard label="Urgent & active" value={stats.urgentOpen} icon={Flame} tone="red" hint="Open or in progress" />
        <StatCard label="Unassigned" value={stats.unassignedOpen} icon={UserX} tone="slate" hint="Active tickets with no owner" />
        <StatCard label="Avg. resolution" value={formatHours(stats.avgResolutionHours)} icon={Hourglass} tone="violet" hint="Created to resolved" />
        <StatCard label="Registered users" value={stats.userCount} icon={Users} tone="brand" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <ChartCard title="Ticket volume" description="New tickets over the last 14 days" className="lg:col-span-2">
          <TrendChart data={stats.trend} />
        </ChartCard>
        <ChartCard title="By status">
          <StatusDonut counts={byStatus} />
        </ChartCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="By priority">
          <PriorityChart counts={stats.byPriority} />
        </ChartCard>
        <ChartCard title="By category">
          <CategoryChart counts={stats.byCategory} />
        </ChartCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <RecentTickets tickets={stats.recentTickets} showRequester />
        <section className="card">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Recent activity</h2>
            <Link to="/admin/activity" className="text-xs font-medium text-brand-600 hover:text-brand-700">
              View log
            </Link>
          </div>
          <div className="px-5 py-4">
            {stats.recentActivity.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No activity yet.</p>
            ) : (
              <ol>
                {stats.recentActivity.map((entry) => (
                  <ActivityItem key={entry._id} entry={entry} showTicket />
                ))}
              </ol>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
