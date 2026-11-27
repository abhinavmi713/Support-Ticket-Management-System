import { api, unwrap, unwrapPage } from './client';

const clean = (params) =>
  Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  );

export const authApi = {
  me: () => unwrap(api.get('/auth/me')).then((d) => d.user),
  login: (body) => unwrap(api.post('/auth/login', body)).then((d) => d.user),
  register: (body) => unwrap(api.post('/auth/register', body)).then((d) => d.user),
  logout: () => api.post('/auth/logout'),
};

export const ticketsApi = {
  list: (params) => unwrapPage(api.get('/tickets', { params: clean(params) })),
  get: (id) => unwrap(api.get(`/tickets/${id}`)),
  create: (body) => unwrap(api.post('/tickets', body)),
  update: (id, body) => unwrap(api.patch(`/tickets/${id}`, body)),
  updateStatus: (id, status) => unwrap(api.patch(`/tickets/${id}/status`, { status })),
  assign: (id, assignedTo) => unwrap(api.patch(`/tickets/${id}/assign`, { assignedTo })),
  remove: (id) => api.delete(`/tickets/${id}`),
  comments: (id) => unwrap(api.get(`/tickets/${id}/comments`)),
  addComment: (id, body) => unwrap(api.post(`/tickets/${id}/comments`, { body })),
  activity: (id) => unwrap(api.get(`/tickets/${id}/activity`)),
};

export const dashboardApi = {
  stats: () => unwrap(api.get('/dashboard/stats')),
};

export const notificationsApi = {
  list: (params) => unwrapPage(api.get('/notifications', { params: clean(params) })),
  markRead: (id) => unwrap(api.patch(`/notifications/${id}/read`)),
  markAllRead: () => unwrap(api.patch('/notifications/read-all')),
};

export const adminApi = {
  users: (params) => unwrapPage(api.get('/admin/users', { params: clean(params) })),
  admins: () => unwrap(api.get('/admin/users/admins')),
  updateUser: (id, body) => unwrap(api.patch(`/admin/users/${id}`, body)),
  activity: (params) => unwrapPage(api.get('/admin/activity', { params: clean(params) })),
};
