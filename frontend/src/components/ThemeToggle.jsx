import { useEffect, useState } from 'react';
import { MoonLinearIcon, SunLinearIcon } from '@solar-icons/react';

export default function ThemeToggle() {
    const [dark, setDark] = useState(() => {
        const saved = localStorage.getItem('theme');
        return saved !== 'light';
    });

    useEffect(() => {
        const root = document.documentElement;
        if (dark) {
            root.classList.add('dark');
            localStorage.setItem('theme', 'dark');
        } else {
            root.classList.remove('dark');
            localStorage.setItem('theme', 'light');
        }
    }, [dark]);

    return (
        <button
            type="button"
            onClick={() => setDark(!dark)}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={dark ? 'Light mode' : 'Dark mode'}
            className="p-2 rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
        >
            {dark ? (
                <SunLinearIcon className="w-4 h-4" />
            ) : (
                <MoonLinearIcon className="w-4 h-4" />
            )}
        </button>
    );
}
