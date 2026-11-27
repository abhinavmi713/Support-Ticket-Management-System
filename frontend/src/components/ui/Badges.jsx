import clsx from 'clsx';
import { CATEGORY_MAP, PRIORITY_MAP, STATUS_MAP } from '../../lib/constants';

const base = 'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset';

export function StatusBadge({ status }) {
  const meta = STATUS_MAP[status];
  return <span className={clsx(base, meta?.badge)}>{meta?.label ?? status}</span>;
}

export function PriorityBadge({ priority }) {
  const meta = PRIORITY_MAP[priority];
  return (
    <span className={clsx(base, meta?.badge)}>
      <span className={clsx('h-1.5 w-1.5 rounded-full', meta?.dot)} aria-hidden="true" />
      {meta?.label ?? priority}
    </span>
  );
}

export function CategoryBadge({ category }) {
  return (
    <span className={clsx(base, 'bg-white text-slate-600 ring-slate-200')}>
      {CATEGORY_MAP[category]?.label ?? category}
    </span>
  );
}

export function RoleBadge({ role }) {
  return (
    <span
      className={clsx(
        base,
        role === 'admin' ? 'bg-brand-50 text-brand-700 ring-brand-600/20' : 'bg-slate-50 text-slate-600 ring-slate-500/20',
      )}
    >
      {role === 'admin' ? 'Admin' : 'User'}
    </span>
  );
}
