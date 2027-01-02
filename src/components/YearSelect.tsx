export interface YearSelectProps {
    label: string;
    minYear: number;
    maxYear: number;
    value: string | number;
    onChange: (year: string) => void;
}

export default function YearSelect({
                                       label,
                                       minYear,
                                       maxYear,
                                       value,
                                       onChange,
                                   }: YearSelectProps) {
    const current = value ? Number(value) : minYear;

    const step = (delta: number) => {
        const next = Math.min(maxYear, Math.max(minYear, current + delta));
        onChange(String(next));
    };

    return (
        <div className="flex flex-col gap-1">
      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
        {label}
      </span>
            <div className="flex items-center h-[40px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden">
                <button
                    type="button"
                    onClick={() => step(-1)}
                    disabled={current <= minYear}
                    aria-label={`Decrease ${label}`}
                    className="w-10 h-full flex items-center justify-center text-lg font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent transition"
                >
                    −
                </button>
                <span className="flex-1 text-center text-sm font-semibold text-slate-900 dark:text-slate-100">
          {current}
        </span>
                <button
                    type="button"
                    onClick={() => step(1)}
                    disabled={current >= maxYear}
                    aria-label={`Increase ${label}`}
                    className="w-10 h-full flex items-center justify-center text-lg font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent transition"
                >
                    +
                </button>
            </div>
        </div>
    );
}