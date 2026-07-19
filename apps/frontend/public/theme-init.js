// Выставляет сохранённую тему до первой отрисовки приложения без inline-скриптов.
(function () {
  try {
    var stored = localStorage.getItem('system-atlas:theme');
    var theme = stored || 'dark';
    var isDark =
      theme === 'dark' ||
      (theme === 'system' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', isDark);
  } catch (e) {}
})();
