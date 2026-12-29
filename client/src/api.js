export const token = {
  get: () => localStorage.getItem('nn_token'),
  set: (value) => (value ? localStorage.setItem('nn_token', value) : localStorage.removeItem('nn_token')),
};

export async function api(path, { method = 'GET', body, form, signal } = {}) {
  const headers = {};
  if (token.get()) headers.Authorization = `Bearer ${token.get()}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(`/api${path}`, { method, headers, body: form ?? (body && JSON.stringify(body)), signal });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Could not reach the server. Try again.');
  return data;
}

export const taka = (n) => `৳${n.toLocaleString('en-IN')}`;
export const distance = (m) => (m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1)} km`);
export const label = (s) => s[0].toUpperCase() + s.slice(1);

// Shrinks a photo on the phone before upload, to save mobile data.
export async function shrink(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.75));
}
