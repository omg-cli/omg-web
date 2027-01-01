(() => {
  const root = document.documentElement;
  const key = 'omg-theme';
  let preference;

  function readPreference() {
    try {
      const stored = localStorage.getItem(key);
      return stored === 'dark' || stored === 'light' ? stored : undefined;
    } catch {
      return undefined;
    }
  }

  function apply() {
    const theme = preference ?? 'dark';
    root.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#101010' : '#ffffff');
  }

  preference = readPreference();
  apply();
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) {
      preference = readPreference();
      apply();
    }
  });
  document.addEventListener('click', event => {
    if (!(event.target instanceof Element) || !event.target.closest('[data-theme-toggle]')) return;
    preference = root.dataset.theme === 'light' ? 'dark' : 'light';
    apply();
    try {
      localStorage.setItem(key, preference);
    } catch {
      // Keep the selected theme for this page when storage is unavailable.
      root.dataset.themePersistence = 'unavailable';
    }
  });
})();
