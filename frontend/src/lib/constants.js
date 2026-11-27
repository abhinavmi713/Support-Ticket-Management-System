export const STATUSES = [
  { value: 'open', label: 'Open', badge: 'bg-sky-50 text-sky-700 ring-sky-600/20', color: '#0ea5e9' },
  { value: 'in_progress', label: 'In Progress', badge: 'bg-amber-50 text-amber-700 ring-amber-600/20', color: '#f59e0b' },
  { value: 'resolved', label: 'Resolved', badge: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20', color: '#10b981' },
  { value: 'closed', label: 'Closed', badge: 'bg-slate-100 text-slate-600 ring-slate-500/20', color: '#94a3b8' },
];

export const PRIORITIES = [
  { value: 'low', label: 'Low', badge: 'bg-slate-100 text-slate-600 ring-slate-500/20', dot: 'bg-slate-400', color: '#94a3b8' },
  { value: 'medium', label: 'Medium', badge: 'bg-blue-50 text-blue-700 ring-blue-600/20', dot: 'bg-blue-500', color: '#3b82f6' },
  { value: 'high', label: 'High', badge: 'bg-orange-50 text-orange-700 ring-orange-600/20', dot: 'bg-orange-500', color: '#f97316' },
  { value: 'urgent', label: 'Urgent', badge: 'bg-red-50 text-red-700 ring-red-600/20', dot: 'bg-red-500', color: '#ef4444' },
];

export const CATEGORIES = [
  { value: 'technical', label: 'Technical' },
  { value: 'billing', label: 'Billing' },
  { value: 'account', label: 'Account' },
  { value: 'feature_request', label: 'Feature Request' },
  { value: 'bug', label: 'Bug' },
  { value: 'general', label: 'General' },
];

export const STATUS_TRANSITIONS = {
  open: ['in_progress', 'resolved', 'closed'],
  in_progress: ['open', 'resolved', 'closed'],
  resolved: ['in_progress', 'closed'],
  closed: ['open'],
};

export const SORT_OPTIONS = [
  { value: 'createdAt:desc', label: 'Newest first' },
  { value: 'createdAt:asc', label: 'Oldest first' },
  { value: 'updatedAt:desc', label: 'Recently updated' },
  { value: 'priority:desc', label: 'Priority: high to low' },
  { value: 'priority:asc', label: 'Priority: low to high' },
  { value: 'title:asc', label: 'Title: A to Z' },
];

const byValue = (list) => Object.fromEntries(list.map((item) => [item.value, item]));
export const STATUS_MAP = byValue(STATUSES);
export const PRIORITY_MAP = byValue(PRIORITIES);
export const CATEGORY_MAP = byValue(CATEGORIES);
