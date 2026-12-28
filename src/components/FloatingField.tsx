import React from 'react';

export interface FloatingInputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
}

export function FloatingInput({
  id,
  label,
  type = 'text',
  className = '',
  ...props
}: FloatingInputProps) {
  return (
    <div className="relative">
      <input
        id={id}
        type={type}
        placeholder=" "
        className={`peer w-full rounded-xl bg-white dark:bg-slate-900 px-3.5 pt-5 pb-2 text-sm text-slate-900 dark:text-slate-100 transition-colors ${className}`}
        {...props}
      />
      <label
        htmlFor={id}
        className="pointer-events-none absolute left-3.5 top-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 transition-all duration-150 peer-placeholder-shown:top-3.5 peer-placeholder-shown:text-sm peer-placeholder-shown:font-normal peer-focus:top-1.5 peer-focus:text-[11px] peer-focus:font-medium peer-focus:text-indigo-600 dark:peer-focus:text-indigo-400 peer-autofill:top-1.5 peer-autofill:text-[11px] peer-autofill:font-medium"
      >
        {label}
      </label>
    </div>
  );
}

export interface FloatingSelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  id: string;
  label: string;
  children: React.ReactNode;
}

export function FloatingSelect({
  id,
  label,
  value,
  children,
  className = '',
  ...props
}: FloatingSelectProps) {
  const hasValue =
    value !== undefined && value !== null && String(value).length > 0;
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
