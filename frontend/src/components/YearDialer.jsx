import { useEffect, useRef } from 'react';

const ITEM_HEIGHT = 40;

/**
 * Bounded vertical scroll-snap wheel/dialer picker for selecting a 4-digit year.
 */
export default function YearDialer({ label, minYear, maxYear, value, onChange }) {
    const listRef = useRef(null);
    const years = [];
    for (let y = minYear; y <= maxYear; y++) years.push(y);

    const selectedYear = value ? Number(value) : maxYear;

    useEffect(() => {
        const el = listRef.current;
        if (!el) return;
        const idx = years.indexOf(selectedYear);
        if (idx >= 0) {
            el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'auto' });
        }
    }, [minYear, maxYear]); // eslint-disable-line react-hooks/exhaustive-deps

    const handleScroll = () => {
        const el = listRef.current;
        if (!el) return;
        const idx = Math.round(el.scrollTop / ITEM_HEIGHT);
        const clamped = Math.max(0, Math.min(years.length - 1, idx));
        const nextYear = years[clamped];
        if (nextYear !== undefined && String(nextYear) !== String(value)) {
            onChange(String(nextYear));
        }
    };

    const scrollToYear = (year) => {
        const el = listRef.current;
        const idx = years.indexOf(year);
        if (el && idx >= 0) {
            el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'smooth' });
        }
        onChange(String(year));
    };

    return (
        <div className="flex flex-col">
            <div className="relative h-[40px] overflow-hidden select-none border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl">
                {/* Inline label */}
                <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center z-10">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {label}
                    </span>
                </div>

                <div
                    ref={listRef}
                    onScroll={handleScroll}
                    className="h-full overflow-y-auto snap-y snap-mandatory no-scrollbar"
                    style={{ scrollbarWidth: 'none' }}
                >
                    {years.map((yr) => {
                        const active = String(yr) === String(selectedYear);
                        return (
                            <button
                                key={yr}
                                type="button"
                                onClick={() => scrollToYear(yr)}
                                className={`w-full h-[40px] snap-center flex items-center justify-end pr-3 text-sm transition ${
                                    active
                                        ? 'font-semibold text-slate-900 dark:text-slate-100'
                                        : 'font-normal text-slate-400 dark:text-slate-500'
                                }`}
                            >
                                {yr}
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
