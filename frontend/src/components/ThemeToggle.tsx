import { useTheme } from '../context/ThemeContext';

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button
      onClick={toggle}
      aria-label="Toggle color theme"
      className="flex items-center gap-2 rounded-full border border-slate-300 dark:border-ink-700 px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:border-teal-500 hover:text-teal-500 transition-colors"
    >
      <span>{theme === 'dark' ? '🌙' : '☀️'}</span>
      {theme === 'dark' ? 'Dark' : 'Light'}
    </button>
  );
}
