import { requests } from './status.js';

export const token = {
  get: () => localStorage.getItem('nn_token'),
  set: (value) => (value ? localStorage.setItem('nn_token', value) : localStorage.removeItem('nn_token')),
};

const RETRY_WAITS = [1000, 2000, 4000, 8000];
const UNREACHABLE = 'We cannot reach NearNest right now. Check your connection and try again.';
const EXPIRED = 'Your log-in has expired. Please log in again.';

// auth.jsx says here what to do when the server no longer accepts the token.
let sessionEnded = () => {};
export const onSessionEnd = (action) => { sessionEnded = action; };

const unreachable = () => Object.assign(new Error(UNREACHABLE), { unreachable: true });

const wait = (ms, signal) => new Promise((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal?.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
});

async function send(path, { method = 'GET', body, form, signal }) {
  const headers = {};
  const used = token.get();
  if (used) headers.Authorization = `Bearer ${used}`;
  if (body) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: form ?? (body && JSON.stringify(body)), signal });
  } catch {
    signal?.throwIfAborted();
    throw unreachable();
  }
  const empty = res.status === 204;
  const data = empty ? null : await res.json().catch(() => null);
  signal?.throwIfAborted();
  if ([502, 503, 504].includes(res.status) || (res.ok && !data && !empty)) throw unreachable();
  requests.answered();
  // A wrong password is also a 401. A newer token is not touched.
  if (res.status === 401 && path !== '/auth/login' && token.get() === used) {
    token.set(null);
    sessionEnded(EXPIRED);
    throw Object.assign(new Error(EXPIRED), { status: 401 });
  }
  if (!res.ok) throw Object.assign(new Error(data?.error || UNREACHABLE), { status: res.status });
  return data;
}

// Reads are tried again while the free server wakes up. Writes never are: the
// first try may have worked.
export async function api(path, options = {}) {
  const waits = options.method && options.method !== 'GET' ? [] : RETRY_WAITS;
  requests.started();
  try {
    for (const ms of waits) {
      try {
        return await send(path, options);
      } catch (e) {
        if (!e.unreachable) throw e;
        await wait(ms, options.signal);
      }
    }
    return await send(path, options);
  } catch (e) {
    if (e.unreachable) requests.unreachable();
    throw e;
  } finally {
    requests.ended();
  }
}

export const taka = (n) => `৳${n.toLocaleString('en-IN')}`;
export const distance = (m) => (m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1)} km`);
export const label = (s) => s[0].toUpperCase() + s.slice(1);
export const roomCount = (n) => `${n} ${n === 1 ? 'room' : 'rooms'}`;
// Demo listings carry a "Demo" tag, so their title does not need to say it too.
export const titleOf = (l) => (l.isDemo ? l.title.replace(/^\[Demo\]\s*/i, '') : l.title);

// Shrinks a photo on the phone before upload, to save mobile data.
export async function shrink(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw new Error('This photo could not be opened. Use a JPG, PNG or WebP file.');
  });
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.75));
}
