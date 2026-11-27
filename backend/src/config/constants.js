export const ROLES = Object.freeze({ USER: 'user', ADMIN: 'admin' });

export const TICKET_STATUS = Object.freeze({
  OPEN: 'open',
  IN_PROGRESS: 'in_progress',
  RESOLVED: 'resolved',
  CLOSED: 'closed',
});

export const TICKET_PRIORITY = Object.freeze({
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  URGENT: 'urgent',
});

export const PRIORITY_RANK = Object.freeze({ low: 1, medium: 2, high: 3, urgent: 4 });

export const TICKET_CATEGORY = Object.freeze({
  TECHNICAL: 'technical',
  BILLING: 'billing',
  ACCOUNT: 'account',
  FEATURE_REQUEST: 'feature_request',
  BUG: 'bug',
  GENERAL: 'general',
});

export const STATUS_TRANSITIONS = Object.freeze({
  open: ['in_progress', 'resolved', 'closed'],
  in_progress: ['open', 'resolved', 'closed'],
  resolved: ['in_progress', 'closed'],
  closed: ['open'],
});

export const USER_EDITABLE_STATUSES = Object.freeze([TICKET_STATUS.OPEN]);

export const SORTABLE_TICKET_FIELDS = Object.freeze([
  'createdAt',
  'updatedAt',
  'priority',
  'status',
  'title',
  'ticketNumber',
]);
