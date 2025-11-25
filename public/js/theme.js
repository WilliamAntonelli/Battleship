(function () {
  const root = document.documentElement;
  const stored = localStorage.getItem('bs-theme');
  if (stored) {
    root.setAttribute('data-theme', stored);
  }

  function toggleTheme() {
    const current = root.getAttribute('data-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    localStorage.setItem('bs-theme', next);
  }

  const btn = document.getElementById('themeToggle');
  if (btn) {
    btn.addEventListener('click', toggleTheme);
  }
})();
