const liveView = document.querySelector('#live-view');
const indicator = document.querySelector('#stream-status');
const fragmentUrl = new URL('/live/sections', location.href);
fragmentUrl.searchParams.set('view', liveView.dataset.view);
const deferred = new Map();
const socketUrl = new URL('/live', location.href);
socketUrl.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
let wantedVersion = '';
let fetching = false;
let lastHydration = Date.now();
let reconnectDelay = 1000;
let socket;

function indicate(message) {
  if (indicator.textContent !== message) indicator.textContent = message;
  indicator.hidden = false;
}

function matchingControl(replacement, active) {
  if (active.matches('details[id] > summary')) {
    return replacement.querySelector(`#${CSS.escape(active.parentElement.id)} > summary`);
  }
  if (active.matches('a[href]')) {
    return Array.from(replacement.querySelectorAll('a[href]')).find(
      link =>
        link.getAttribute('href') === active.getAttribute('href') &&
        link.textContent === active.textContent
    );
  }
  return null;
}

function applyRegion(current, replacement) {
  for (const details of current.querySelectorAll('details[id][open]')) {
    replacement.querySelector(`#${CSS.escape(details.id)}`)?.setAttribute('open', '');
  }
  if (current.isEqualNode(replacement)) return true;
  const active = document.activeElement;
  const focus = current.contains(active) ? matchingControl(replacement, active) : null;
  if (current.contains(active) && !focus) return false;
  const scroll = current.querySelector('.table-wrap')?.scrollLeft ?? 0;
  current.replaceWith(replacement);
  const table = replacement.querySelector('.table-wrap');
  if (table) table.scrollLeft = scroll;
  focus?.focus({ preventScroll: true });
  return true;
}

function applyDeferred() {
  for (const [id, replacement] of deferred) {
    const current = document.getElementById(id);
    if (!current || applyRegion(current, replacement)) deferred.delete(id);
  }
}

async function hydrate(checkCurrent = false) {
  if (fetching || (!checkCurrent && (!wantedVersion || wantedVersion === liveView.dataset.version)))
    return;
  fetching = true;
  const requested = wantedVersion;
  try {
    const response = await fetch(fragmentUrl, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    const parsed = new DOMParser().parseFromString(await response.text(), 'text/html');
    const fragment = parsed.querySelector('#live-view');
    if (!fragment || fragment.dataset.view !== liveView.dataset.view)
      throw new Error('Advisory snapshot missing');
    const version = fragment.dataset.version;
    lastHydration = Date.now();

    for (const replacement of parsed.querySelectorAll('[data-live-region]')) {
      const current = document.getElementById(replacement.id);
      if (!current) continue;
      if (applyRegion(current, replacement)) {
        deferred.delete(current.id);
      } else {
        deferred.set(current.id, replacement);
      }
    }
    liveView.dataset.version = version;
    if (wantedVersion === requested) wantedVersion = version;
  } catch {
    indicate('Update interrupted. Reconnecting…');
    socket?.close();
  } finally {
    fetching = false;
  }
  if (wantedVersion && wantedVersion !== requested) void hydrate();
}

function connect() {
  socket = new WebSocket(socketUrl);
  socket.addEventListener('open', () => {
    reconnectDelay = 1000;
    indicator.hidden = true;
  });
  socket.addEventListener('message', event => {
    indicator.hidden = true;
    wantedVersion = event.data;
    void hydrate();
  });
  socket.addEventListener('close', () => {
    indicate('Live updates reconnecting…');
    setTimeout(connect, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 2, 30_000);
  });
}

function checkFreshness() {
  if (!document.hidden && Date.now() - lastHydration >= 60_000) void hydrate(true);
}

setInterval(checkFreshness, 60_000);
document.addEventListener('visibilitychange', checkFreshness);
document.addEventListener('focusout', () => queueMicrotask(applyDeferred));
connect();
