const liveView = document.querySelector('#live-view');
const indicator = document.querySelector('#stream-status');
const deferred = new Map();
let wantedVersion = '';
let fetching = false;
let reconnectDelay = 1000;
let socket;
let activeEcosystem = 'all';

/* ── Live Omni-Search Typeahead (CVEs + Packages) ─────────────────────── */
function makePill(text, cls) {
  const span = document.createElement('span');
  span.className = `pill ${cls}`;
  span.textContent = text;
  return span;
}

function isSafeResultUrl(value) {
  const href = String(value ?? '');
  return href.startsWith('/') || href.startsWith('https://');
}

function initOmniSearch() {
  const forms = document.querySelectorAll('[data-omni-search]');
  for (const form of forms) {
    const input = form.querySelector('input[type="search"]');
    const dropdown = form.querySelector('.omni-dropdown');
    if (!input || !dropdown) continue;

    let timer = 0;
    let controller = null;
    let activeIndex = -1;

    function close() {
      dropdown.hidden = true;
      dropdown.textContent = '';
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      activeIndex = -1;
    }

    function items() {
      return Array.from(dropdown.querySelectorAll('a.omni-option'));
    }

    function highlight(next) {
      const list = items();
      if (!list.length) return;
      activeIndex = ((next % list.length) + list.length) % list.length;
      list.forEach((el, idx) => {
        const isCurrent = idx === activeIndex;
        el.classList.toggle('active', isCurrent);
        el.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
      });
      const current = list[activeIndex];
      if (current?.id) input.setAttribute('aria-activedescendant', current.id);
      current?.scrollIntoView({ block: 'nearest' });
    }

    function renderGroup(heading, rows) {
      if (!rows.length) return;
      const label = document.createElement('div');
      label.className = 'omni-group-label';
      label.textContent = heading;
      dropdown.appendChild(label);
      for (const el of rows) dropdown.appendChild(el);
    }

    function renderResults(data) {
      dropdown.textContent = '';
      activeIndex = -1;
      input.removeAttribute('aria-activedescendant');
      let optionSeq = 0;

      const pkgEls = (data.packages || []).map(pkg => {
        const a = document.createElement('a');
        a.id = `${input.id}-opt-${optionSeq++}`;
        a.className = 'omni-option';
        a.setAttribute('role', 'option');
        a.setAttribute('aria-selected', 'false');
        a.href = `/package?ecosystem=${encodeURIComponent(pkg.ecosystem)}&name=${encodeURIComponent(pkg.name)}`;

        const left = document.createElement('div');
        left.className = 'omni-opt-main';
        const title = document.createElement('strong');
        title.textContent = pkg.name;
        left.appendChild(title);
        left.appendChild(makePill(pkg.ecosystem, 'pill-muted'));
        if (pkg.malware) left.appendChild(makePill('Malware', 'pill-danger'));
        if (pkg.inKev) left.appendChild(makePill('KEV', 'pill-danger'));

        const right = document.createElement('span');
        right.className = 'omni-opt-meta';
        right.textContent = `${pkg.advisories} ${pkg.advisories === 1 ? 'advisory' : 'advisories'}`;

        a.append(left, right);
        return a;
      });

      const advEls = (data.advisories || [])
        .filter(adv => isSafeResultUrl(adv.url))
        .map(adv => {
          const a = document.createElement('a');
          a.id = `${input.id}-opt-${optionSeq++}`;
          a.className = 'omni-option';
          a.setAttribute('role', 'option');
          a.setAttribute('aria-selected', 'false');
          a.href = adv.url;

          const left = document.createElement('div');
          left.className = 'omni-opt-main';
          const title = document.createElement('strong');
          title.textContent = adv.label;
          left.appendChild(title);
          if (adv.kind === 'malware') left.appendChild(makePill('Malware', 'pill-danger'));
          if (adv.inKev) left.appendChild(makePill('KEV', 'pill-danger'));

          const right = document.createElement('span');
          right.className = 'omni-opt-meta';
          right.textContent = adv.meta;

          a.append(left, right);
          return a;
        });

      renderGroup('Packages', pkgEls);
      renderGroup('CVEs & Advisories', advEls);

      if (!pkgEls.length && !advEls.length) {
        const empty = document.createElement('div');
        empty.className = 'omni-empty';
        empty.textContent = `No instant matches for "${data.query}" — press Enter to search.`;
        dropdown.appendChild(empty);
      }

      dropdown.hidden = false;
      input.setAttribute('aria-expanded', 'true');
    }

    function renderError() {
      dropdown.textContent = '';
      activeIndex = -1;
      input.removeAttribute('aria-activedescendant');
      const empty = document.createElement('div');
      empty.className = 'omni-empty';
      empty.textContent = 'Search temporarily unavailable — press Enter to retry.';
      dropdown.appendChild(empty);
      dropdown.hidden = false;
      input.setAttribute('aria-expanded', 'true');
    }

    async function queryNow(q) {
      controller?.abort();
      controller = new AbortController();
      form.dataset.loading = 'true';
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          if (input.value.trim() === q) renderError();
          return;
        }
        const data = await res.json();
        if (input.value.trim() === q) renderResults(data);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        if (input.value.trim() === q) renderError();
      } finally {
        delete form.dataset.loading;
      }
    }

    input.addEventListener('input', () => {
      clearTimeout(timer);
      const q = input.value.trim();
      if (q.length < 2) {
        controller?.abort();
        close();
        return;
      }
      timer = setTimeout(() => void queryNow(q), 150);
    });

    input.addEventListener('keydown', event => {
      if (dropdown.hidden) return;
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        highlight(activeIndex + 1);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        highlight(activeIndex - 1);
      } else if (event.key === 'Enter' && activeIndex >= 0) {
        const chosen = items()[activeIndex];
        if (chosen) {
          event.preventDefault();
          location.href = chosen.href;
        }
      } else if (event.key === 'Escape') {
        close();
      }
    });

    document.addEventListener('click', event => {
      if (event.target instanceof Node && !form.contains(event.target)) close();
    });
  }

  // "/" keyboard shortcut focuses the primary Omni-Search bar
  document.addEventListener('keydown', event => {
    if (
      event.key !== '/' ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLTextAreaElement ||
      event.target instanceof HTMLSelectElement ||
      (event.target instanceof HTMLElement && event.target.isContentEditable)
    ) {
      return;
    }
    const primary = document.querySelector('[data-omni-search] input[type="search"]');
    if (primary instanceof HTMLInputElement) {
      event.preventDefault();
      primary.focus();
      primary.select();
    }
  });
}

/* ── Ecosystem Filter Pills ───────────────────────────────────────────── */
function applyEcosystemFilter(root = document) {
  const section = root.querySelector('#package-advisories');
  if (!section) return;
  for (const button of section.querySelectorAll('[data-eco-filter]')) {
    const selected = button.dataset.ecoFilter === activeEcosystem;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', selected ? 'true' : 'false');
  }
  const items = Array.from(section.querySelectorAll('li[data-ecosystem]'));
  let visibleCount = 0;
  for (const item of items) {
    const hidden = activeEcosystem !== 'all' && item.dataset.ecosystem !== activeEcosystem;
    item.hidden = hidden;
    if (!hidden) visibleCount += 1;
  }
  let empty = section.querySelector('.eco-empty');
  if (items.length > 0 && visibleCount === 0) {
    if (!empty) {
      empty = document.createElement('p');
      empty.className = 'eco-empty';
      empty.setAttribute('role', 'status');
      section.appendChild(empty);
    }
    empty.textContent =
      'No recent advisories in this ecosystem snapshot. Use search above to query the full archive.';
  } else if (empty) {
    empty.remove();
  }
}

document.addEventListener('click', event => {
  const quickSearch =
    event.target instanceof Element ? event.target.closest('[data-quick-search]') : null;
  if (quickSearch instanceof HTMLButtonElement && quickSearch.dataset.quickSearch) {
    const input = document.querySelector('[data-omni-search] input[type="search"]');
    if (input instanceof HTMLInputElement) {
      input.value = quickSearch.dataset.quickSearch;
      input.focus();
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    return;
  }
  const copyButton = event.target instanceof Element ? event.target.closest('[data-copy]') : null;
  if (copyButton instanceof HTMLButtonElement && copyButton.dataset.copy) {
    const value = copyButton.dataset.copy;
    const defaultLabel = copyButton.dataset.copyLabel || 'Copy ID';
    void navigator.clipboard?.writeText(value).then(
      () => {
        copyButton.textContent = 'Copied';
        copyButton.dataset.copied = 'true';
        setTimeout(() => {
          copyButton.textContent = defaultLabel;
          delete copyButton.dataset.copied;
        }, 1800);
      },
      () => undefined
    );
    return;
  }
  const button = event.target instanceof Element ? event.target.closest('[data-eco-filter]') : null;
  if (!button) return;
  activeEcosystem = button.dataset.ecoFilter || 'all';
  applyEcosystemFilter();
});

/* ── Live WebSocket Snapshot Patching ─────────────────────────────────── */
function indicate(message, connected = false) {
  if (!indicator) return;
  if (indicator.textContent !== message) indicator.textContent = message;
  indicator.hidden = false;
  indicator.toggleAttribute('data-connected', connected);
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

async function hydrate() {
  if (!liveView || fetching || !wantedVersion || wantedVersion === liveView.dataset.version) return;
  fetching = true;
  const requested = wantedVersion;
  try {
    const activeTab = liveView.dataset.tab || 'threats';
    const response = await fetch(`/live/sections?tab=${encodeURIComponent(activeTab)}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    const parsed = new DOMParser().parseFromString(await response.text(), 'text/html');
    const version = parsed.querySelector('#live-view')?.dataset.version;
    if (!version) throw new Error('Advisory snapshot missing');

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
    applyEcosystemFilter();
  } catch {
    indicate('Update interrupted. Reconnecting…');
    socket?.close();
  } finally {
    fetching = false;
  }
  if (wantedVersion !== requested) void hydrate();
}

function connect() {
  const socketUrl = new URL('/live', location.href);
  socketUrl.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  socket = new WebSocket(socketUrl);
  socket.addEventListener('open', () => {
    reconnectDelay = 1000;
    indicate('Live updates', true);
  });
  socket.addEventListener('message', event => {
    indicate('Live updates', true);
    wantedVersion = event.data;
    void hydrate();
  });
  socket.addEventListener('close', () => {
    indicate('Live updates reconnecting…');
    setTimeout(connect, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 2, 30_000);
  });
}

initOmniSearch();
applyEcosystemFilter();
if (document.body.dataset.livePage === 'true' && liveView) {
  document.addEventListener('focusout', () => queueMicrotask(applyDeferred));
  connect();
}
