import { useState } from 'react';
import { EyeClosedLinearIcon, EyeLinearIcon } from '@solar-icons/react';

/**
 * Borderless floating-label input and select primitives.
 */
export function FloatingInput({ id, label, type = 'text', className = '', ...props }) {
    const isPassword = type === 'password';
    const [visible, setVisible] = useState(false);
    const resolvedType = isPassword && visible ? 'text' : type;

    return (
        <div className="relative">
            <input
                id={id}
                type={resolvedType}
                placeholder=" "
                className={`peer w-full rounded-xl bg-white dark:bg-slate-900 px-3.5 pt-5 pb-2 text-sm text-slate-900 dark:text-slate-100 transition-colors ${
                    isPassword ? 'pr-10' : ''
                } ${className}`}
                {...props}
            />
            <label
                htmlFor={id}
                className="pointer-events-none absolute left-3.5 top-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 transition-all duration-150 peer-placeholder-shown:top-3.5 peer-placeholder-shown:text-sm peer-placeholder-shown:font-normal peer-focus:top-1.5 peer-focus:text-[11px] peer-focus:font-medium peer-focus:text-indigo-600 dark:peer-focus:text-indigo-400 peer-autofill:top-1.5 peer-autofill:text-[11px] peer-autofill:font-medium"
            >
                {label}
            </label>
            {isPassword && (
                <button
                    type="button"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => setVisible((v) => !v)}
                    aria-label={visible ? `Hide ${label}` : `Show ${label}`}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 transition"
                >
                    {visible ? (
                        <EyeClosedLinearIcon className="w-4 h-4" />
                    ) : (
                        <EyeLinearIcon className="w-4 h-4" />
                    )}
                </button>
            )}
        </div>
    );
}

export function FloatingSelect({ id, label, value, children, className = '', ...props }) {
    const hasValue = value !== undefined && value !== null && String(value).length > 0;
    return (
        <div className="relative">
            <select
                id={id}
                value={value}
                className={`w-full rounded-xl bg-white dark:bg-slate-900 px-3.5 pt-5 pb-2 text-sm text-slate-900 dark:text-slate-100 transition-colors ${className}`}
                {...props}
            >
                {children}
            </select>
            <label
                htmlFor={id}
                className={`pointer-events-none absolute left-3.5 transition-all duration-150 ${
                    hasValue
                        ? 'top-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400'
                        : 'top-3.5 text-sm font-normal text-slate-400'
                }`}
            >
                {label}
            </label>
        </div>
    );
}
