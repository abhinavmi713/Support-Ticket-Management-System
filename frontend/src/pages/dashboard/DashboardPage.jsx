import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { dashboardApi } from '../../api/endpoints';
import { ErrorState } from '../../components/ui/Feedback';
import { StatCardSkeleton } from '../../components/dashboard/StatCard';
import AdminDashboard from './AdminDashboard';
import UserDashboard from './UserDashboard';

export default function DashboardPage() {
  const { isAdmin } = useAuth();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard'],
    queryFn: dashboardApi.stats,
    refetchInterval: 60000,
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <StatCardSkeleton key={i} />
        ))}
      </div>
    );
  }
  if (error) return <ErrorState error={error} onRetry={refetch} title="Could not load dashboard" />;

  return isAdmin ? <AdminDashboard stats={data} /> : <UserDashboard stats={data} />;
}
