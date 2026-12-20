const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000') + '/api';

export const getToken = () => localStorage.getItem('token');
export const setToken = (token) =>
  token ? localStorage.setItem('token', token) : localStorage.removeItem('token');

const send = async (path, { method = 'GET', body, signal } = {}) => {
  const headers = {};
  const token = getToken();
  const isFile = body instanceof Blob;
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !isFile) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE + path, {
    method,
    headers,
    signal,
    body: body && !isFile ? JSON.stringify(body) : body,
  });
  const data = res.status === 204 ? null : await res.json();
  if (!res.ok) {
    const error = new Error(data?.message || 'Something went wrong');
    error.status = res.status;
    throw error;
  }
  return { data, total: Number(res.headers.get('X-Total-Count')) };
};

export const request = async (path, options) => (await send(path, options)).data;

// A list, plus how many items there are in total
export const listFrom = async (path, params, signal) => {
  const { data, total } = await send(`${path}?${new URLSearchParams(params)}`, { signal });
  return { items: data, total };
};

export const listPosts = async (params, signal) => {
  const { items, total } = await listFrom('/posts', params, signal);
  return { posts: items, total };
};

export const imageUrl = (id) => `${BASE}/images/${id}`;

// Shrinks a photo in the browser before uploading, so pages stay fast
export const uploadImage = async (file) => {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.82));
  return (await request('/images', { method: 'POST', body: blob }))._id;
};
