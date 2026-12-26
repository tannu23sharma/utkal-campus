import { useEffect, useRef } from 'react';

const ITEM_HEIGHT = 40;

export interface YearDialerProps {
  label: string;
  minYear: number;
  maxYear: number;
  value: string | number;
  onChange: (year: string) => void;
}

export default function YearDialer({
  label,
  minYear,
  maxYear,
  value,
  onChange,
}: YearDialerProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const years: number[] = [];
  for (let y = minYear; y <= maxYear; y++) years.push(y);

  const selectedYear = value ? Number(value) : maxYear;
  const selectedYearRef = useRef(selectedYear);
  selectedYearRef.current = selectedYear;

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const count = maxYear - minYear + 1;
    const idx = selectedYearRef.current - minYear;
    if (idx >= 0 && idx < count) {
      el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'auto' });
    }
  }, [minYear, maxYear]);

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

  const scrollToYear = (year: number) => {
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
