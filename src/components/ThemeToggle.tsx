import { useEffect, useState } from 'react';
import {
  LaptopLinearIcon,
  MoonLinearIcon,
  SunLinearIcon,
} from '@solar-icons/react';

type ThemeMode = 'light' | 'dark' | 'device';

function readStoredMode(): ThemeMode {
  if (typeof window === 'undefined') return 'device';
  try {
    const saved = localStorage.getItem('theme');
    if (saved === 'light' || saved === 'dark' || saved === 'device') {
      return saved;
    }
  } catch {
  }
  return 'device';
}

function applyResolvedTheme(mode: ThemeMode) {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = mode === 'dark' || (mode === 'device' && prefersDark);
  document.documentElement.classList.toggle('dark', isDark);
}

const OPTIONS: { id: ThemeMode; label: string }[] = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'device', label: 'Device' },
];

export default function ThemeToggle() {
  const [mode, setMode] = useState<ThemeMode>(readStoredMode);

  useEffect(() => {
    try {
      localStorage.setItem('theme', mode);
    } catch {
    }
    document.cookie = `theme=${mode}; Path=/; Max-Age=31536000; SameSite=Lax`;
    applyResolvedTheme(mode);

    if (mode !== 'device') return;

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => applyResolvedTheme('device');
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, [mode]);

  return (
    <div
      role="radiogroup"
      aria-label="Theme mode"
      className="inline-flex items-center gap-0.5 p-0.5 rounded-full bg-slate-100 dark:bg-slate-800 select-none"
    >
      {OPTIONS.map(({ id, label }) => {
        const active = mode === id;
        const Icon =
          id === 'light'
            ? SunLinearIcon
            : id === 'dark'
              ? MoonLinearIcon
              : LaptopLinearIcon;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            onClick={() => {
              if (id === mode) return;
              const root = document.documentElement;
              root.classList.add('theme-transitioning');
              setMode(id);
              window.setTimeout(() => {
                root.classList.remove('theme-transitioning');
              }, 750);
            }}
            className={`w-7 h-7 rounded-full inline-flex items-center justify-center transition ${
              active
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
          </button>
        );
      })}
    </div>
  );
}
