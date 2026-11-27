import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Search, Users } from 'lucide-react';
import { adminApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { useDebounce } from '../../hooks/useDebounce';
import { formatDate } from '../../lib/format';
import { PageHeader } from '../../components/ui/PageHeader';
import { Select } from '../../components/ui/FormField';
import { Button } from '../../components/ui/Button';
import { RoleBadge } from '../../components/ui/Badges';
import { Avatar, EmptyState, ErrorState, Spinner } from '../../components/ui/Feedback';
import { Pagination } from '../../components/ui/Pagination';
import { ConfirmDialog } from '../../components/ui/Modal';

const ROLE_OPTIONS = [
  { value: 'user', label: 'Users' },
  { value: 'admin', label: 'Admins' },
];

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState(null);
  const debouncedSearch = useDebounce(search);

  const params = { search: debouncedSearch, role, page, limit: 10 };
  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['admin', 'users', params],
    queryFn: () => adminApi.users(params),
    placeholderData: keepPreviousData,
  });

  const update = useMutation({
    mutationFn: ({ id, changes }) => adminApi.updateUser(id, changes),
    onSuccess: (user) => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      queryClient.invalidateQueries({ queryKey: ['admins'] });
      toast.success(`${user.name} updated`);
      setPending(null);
    },
    onError: (err) => {
      toast.error(err.message);
      setPending(null);
    },
  });

  const describe = (action) => {
    if (!action) return '';
    const { user, changes } = action;
    if ('role' in changes) {
      return changes.role === 'admin'
        ? `${user.name} will get full admin access to all tickets and users.`
        : `${user.name} will lose admin access and any tickets assigned to them will be unassigned.`;
    }
    return changes.isActive
      ? `${user.name} will be able to sign in again.`
      : `${user.name} will be signed out and blocked from signing in.`;
  };

  return (
    <>
      <PageHeader title="Users" description="Manage roles and access for everyone on the help desk." />
      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:px-6">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search by name or email..."
              className="input pl-9"
              aria-label="Search users"
            />
          </div>
          <div className="sm:w-44">
            <Select
              aria-label="Filter by role"
              value={role}
              onChange={(event) => {
                setRole(event.target.value);
                setPage(1);
              }}
              options={ROLE_OPTIONS}
              placeholder="All roles"
            />
          </div>
        </div>

        {isLoading ? (
          <Spinner />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : data.items.length === 0 ? (
          <EmptyState icon={Users} title="No users found" description="Try a different search term." />
        ) : (
          <div className={`overflow-x-auto ${isFetching ? 'opacity-60' : ''}`}>
            <table className="min-w-full divide-y divide-slate-100 text-sm">
              <thead className="bg-slate-50/60">
                <tr className="text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                  <th className="px-6 py-3">User</th>
                  <th className="px-3 py-3">Role</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Tickets</th>
                  <th className="hidden px-3 py-3 xl:table-cell">Joined</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((user) => {
                  const self = String(user._id) === String(currentUser._id);
                  return (
                    <tr key={user._id}>
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3">
                          <Avatar name={user.name} />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-900">
                              {user.name} {self && <span className="font-normal text-slate-400">(you)</span>}
                            </p>
                            <p className="truncate text-xs text-slate-500">{user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3.5"><RoleBadge role={user.role} /></td>
                      <td className="px-3 py-3.5">
                        <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${user.isActive ? 'text-emerald-700' : 'text-slate-400'}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${user.isActive ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                          {user.isActive ? 'Active' : 'Deactivated'}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 text-slate-600">{user.ticketCount}</td>
                      <td className="hidden whitespace-nowrap px-3 py-3.5 text-slate-500 xl:table-cell">{formatDate(user.createdAt)}</td>
                      <td className="whitespace-nowrap px-6 py-3.5 text-right">
                        {!self && (
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setPending({ user, changes: { role: user.role === 'admin' ? 'user' : 'admin' } })}
                            >
                              {user.role === 'admin' ? 'Make user' : 'Make admin'}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className={user.isActive ? 'text-red-600 hover:bg-red-50 hover:text-red-700' : ''}
                              onClick={() => setPending({ user, changes: { isActive: !user.isActive } })}
                            >
                              {user.isActive ? 'Deactivate' : 'Activate'}
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pagination meta={data.meta} onPageChange={setPage} />}
      </div>

      <ConfirmDialog
        open={Boolean(pending)}
        onClose={() => setPending(null)}
        onConfirm={() => update.mutate({ id: pending.user._id, changes: pending.changes })}
        loading={update.isPending}
        title="Confirm change"
        confirmLabel="Confirm"
        message={describe(pending)}
      />
    </>
  );
}
