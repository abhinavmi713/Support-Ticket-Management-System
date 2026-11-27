import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { CATEGORIES, PRIORITIES, SORT_OPTIONS, STATUSES } from '../../lib/constants';
import { Select } from '../ui/FormField';
import { Button } from '../ui/Button';

const SEARCH_DEBOUNCE_MS = 350;

const ASSIGNEE_OPTIONS = [
  { value: 'me', label: 'Assigned to me' },
  { value: 'unassigned', label: 'Unassigned' },
];

export function TicketFilters({ filters, setFilters, resetFilters, activeCount, isAdmin }) {
  const [search, setSearch] = useState(filters.search);
  const [urlSearch, setUrlSearch] = useState(filters.search);
  const timer = useRef();

  // Keep the input in sync when the URL changes from outside (reset, back button).
  if (filters.search !== urlSearch) {
    setUrlSearch(filters.search);
    setSearch(filters.search);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  const onSearchChange = (event) => {
    const value = event.target.value;
    setSearch(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setFilters({ search: value.trim() }), SEARCH_DEBOUNCE_MS);
  };

  const onReset = () => {
    clearTimeout(timer.current);
    resetFilters();
  };

  const onSelect = (key) => (event) => setFilters({ [key]: event.target.value });

  return (
    <div className="space-y-3 border-b border-slate-100 p-4 sm:px-6">
      <div className="flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={onSearchChange}
            placeholder="Search by title, description or ticket number..."
            className="input pl-9"
            aria-label="Search tickets"
          />
        </div>
        <div className="md:w-56">
          <Select aria-label="Sort tickets" value={filters.sort} onChange={onSelect('sort')} options={SORT_OPTIONS} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 md:flex md:flex-wrap md:items-center">
        <Select aria-label="Filter by status" value={filters.status} onChange={onSelect('status')} options={STATUSES} placeholder="All statuses" className="md:w-40" />
        <Select aria-label="Filter by priority" value={filters.priority} onChange={onSelect('priority')} options={PRIORITIES} placeholder="All priorities" className="md:w-40" />
        <Select aria-label="Filter by category" value={filters.category} onChange={onSelect('category')} options={CATEGORIES} placeholder="All categories" className="md:w-44" />
        {isAdmin && (
          <Select aria-label="Filter by assignee" value={filters.assignedTo} onChange={onSelect('assignedTo')} options={ASSIGNEE_OPTIONS} placeholder="Any assignee" className="md:w-44" />
        )}
        {activeCount > 0 && (
          <Button variant="ghost" size="sm" onClick={onReset} className="col-span-2 md:col-span-1">
            <RotateCcw className="h-3.5 w-3.5" /> Clear filters ({activeCount})
          </Button>
        )}
      </div>
    </div>
  );
}
