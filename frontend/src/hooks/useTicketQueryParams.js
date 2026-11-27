import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

const DEFAULTS = { page: '1', sort: 'createdAt:desc' };
const KEYS = ['search', 'status', 'priority', 'category', 'assignedTo', 'sort', 'page'];

/** Keeps ticket list filters in the URL so they survive reloads and can be shared. */
export function useTicketQueryParams() {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo(
    () => Object.fromEntries(KEYS.map((key) => [key, searchParams.get(key) ?? DEFAULTS[key] ?? ''])),
    [searchParams],
  );

  const setFilters = useCallback(
    (changes) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          Object.entries(changes).forEach(([key, value]) => {
            if (value === '' || value === undefined || value === DEFAULTS[key]) next.delete(key);
            else next.set(key, value);
          });
          if (!('page' in changes)) next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const resetFilters = useCallback(() => setSearchParams({}, { replace: true }), [setSearchParams]);

  const apiParams = useMemo(() => {
    const [sortBy, order] = filters.sort.split(':');
    return {
      search: filters.search,
      status: filters.status,
      priority: filters.priority,
      category: filters.category,
      assignedTo: filters.assignedTo,
      sortBy,
      order,
      page: Number(filters.page) || 1,
      limit: 10,
    };
  }, [filters]);

  const activeCount = ['search', 'status', 'priority', 'category', 'assignedTo'].filter((key) => filters[key]).length;

  return { filters, setFilters, resetFilters, apiParams, activeCount };
}
