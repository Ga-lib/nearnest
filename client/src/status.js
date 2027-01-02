import { useSyncExternalStore } from 'react';

// The bar under the header: a server that is waking up, and messages that have
// no form or page section of their own. Shared by api.js and the components.
let status = { waking: false, down: false, message: '' };
const listeners = new Set();

function update(patch) {
  if (Object.keys(patch).every((key) => patch[key] === status[key])) return;
  status = { ...status, ...patch };
  listeners.forEach((listener) => listener());
}

export const showMessage = (message) => update({ message });

const SLOW_AFTER = 4000;
// The free host stops after 15 quiet minutes. Before that, a slow request is
// only a slow connection.
const AWAKE_FOR = 10 * 60_000;
let open = 0;
let lastAnswer = -Infinity;
let slowTimer = null;
let idleTimer = null;

function notWaking() {
  clearTimeout(slowTimer);
  slowTimer = null;
  update({ waking: false });
}

// api.js reports the life of each request here.
export const requests = {
  started() {
    open += 1;
    clearTimeout(idleTimer);
    if (Date.now() - lastAnswer > AWAKE_FOR) slowTimer ??= setTimeout(() => update({ waking: true }), SLOW_AFTER);
  },
  answered() {
    lastAnswer = Date.now();
    notWaking();
    update({ down: false });
  },
  unreachable: () => update({ down: true }),
  // A changed filter drops one request and sends the next a moment later, so the
  // bar waits for that one.
  ended() {
    open -= 1;
    if (open === 0) idleTimer = setTimeout(notWaking, 1000);
  },
};

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export const useStatus = () => useSyncExternalStore(subscribe, () => status);
export const useDown = () => useSyncExternalStore(subscribe, () => status.down);
