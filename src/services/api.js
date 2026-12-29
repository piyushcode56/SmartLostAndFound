// All calls to the backend go through here.
const TOKEN = 'findback-token';

export const getToken = () => localStorage.getItem(TOKEN);
export const setToken = (token) => (token ? localStorage.setItem(TOKEN, token) : localStorage.removeItem(TOKEN));

async function request(method, url, body) {
  const headers = {};
  if (getToken()) headers.Authorization = `Bearer ${getToken()}`;
  const isForm = body instanceof FormData;
  if (body && !isForm) headers['Content-Type'] = 'application/json';

  const res = await fetch(`/api${url}`, { method, headers, body: body && !isForm ? JSON.stringify(body) : body });
  const isJson = res.headers.get('content-type')?.includes('json');
  const data = isJson ? await res.json() : await res.blob();
  if (!res.ok) {
    if (res.status === 401 && getToken()) window.dispatchEvent(new Event('session-ended'));
    throw Object.assign(new Error(data.message || 'Request failed'), { status: res.status, data });
  }
  return data;
}

export const api = {
  get: (url) => request('GET', url),
  post: (url, body) => request('POST', url, body),
  put: (url, body = {}) => request('PUT', url, body),
  delete: (url) => request('DELETE', url),
};

// Builds "?a=1&b=2", skipping empty values
export function queryString(values) {
  const params = new URLSearchParams(Object.entries(values).filter(([, v]) => v !== '' && v != null));
  return params.size ? `?${params}` : '';
}

export const imageUrl = (name) => (name ? `/uploads/items/${name}` : null);
