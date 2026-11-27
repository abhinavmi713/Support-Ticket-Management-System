import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  timeout: 15000,
});

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

export class ApiRequestError extends Error {
  constructor(message, { status, code, details } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }

  fieldErrors() {
    return Object.fromEntries(
      (this.details || []).map(({ field, message }) => [field.replace(/^(body|query|params)\./, ''), message]),
    );
  }
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (!error.response) {
      return Promise.reject(new ApiRequestError('Unable to reach the server. Check your connection.'));
    }
    const { status, data, config } = error.response;
    if (status === 401 && !config.url.startsWith('/auth/')) onUnauthorized();
    const body = data?.error || {};
    return Promise.reject(
      new ApiRequestError(body.message || 'Something went wrong', {
        status,
        code: body.code,
        details: body.details,
      }),
    );
  },
);

export const unwrap = (promise) => promise.then((res) => res.data.data);
export const unwrapPage = (promise) => promise.then((res) => ({ items: res.data.data, meta: res.data.meta }));
