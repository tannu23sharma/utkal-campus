'use client';

import { useEffect, useState } from 'react';

interface OdometerCountProps {
  value: number;
  className?: string;
}

interface RollState {
  current: number;
  previous: number | null;
  direction: 'up' | 'down';
  tick: number;
}

export default function OdometerCount({
  value,
  className = '',
}: OdometerCountProps) {
  const safeValue = Math.max(0, Math.trunc(value || 0));
  const [state, setState] = useState<RollState>({
    current: safeValue,
    previous: null,
    direction: 'up',
    tick: 0,
  });

  if (safeValue !== state.current) {
    setState({
      current: safeValue,
      previous: state.current,
      direction: safeValue > state.current ? 'up' : 'down',
      tick: state.tick + 1,
    });
  }

  useEffect(() => {
    if (state.previous === null) return;
    const timer = window.setTimeout(() => {
      setState((prev) =>
        prev.previous === null ? prev : { ...prev, previous: null }
      );
    }, 520);
    return () => window.clearTimeout(timer);
  }, [state.tick, state.previous]);

  const currentStr = String(state.current);
  const previousStr = state.previous === null ? null : String(state.previous);
  const maxLen = Math.max(currentStr.length, previousStr?.length ?? 0);
  const paddedCurrent = currentStr.padStart(maxLen, ' ');
  const paddedPrevious = previousStr ? previousStr.padStart(maxLen, ' ') : null;

  return (
    <span
      className={`inline-flex items-baseline overflow-hidden tabular-nums leading-none ${className}`}
      aria-live="off"
    >
      {Array.from({ length: maxLen }).map((_, idx) => {
        const nextChar = paddedCurrent[idx] ?? '';
        const prevChar = paddedPrevious ? (paddedPrevious[idx] ?? '') : null;
        const changed = prevChar !== null && prevChar !== nextChar;

        if (!changed) {
          return (
            <span key={idx} className="inline-block">
              {nextChar === ' ' ? '' : nextChar}
            </span>
          );
        }

        const inClass =
          state.direction === 'up' ? 'odometer-in-up' : 'odometer-in-down';
        const outClass =
          state.direction === 'up' ? 'odometer-out-up' : 'odometer-out-down';

        return (
          <span
            key={`${idx}-${state.tick}`}
            className="relative inline-grid place-items-center overflow-hidden"
          >
            <span
              aria-hidden="true"
              className={`col-start-1 row-start-1 inline-block ${outClass}`}
            >
              {prevChar === ' ' ? '\u00A0' : prevChar}
            </span>
            <span className={`col-start-1 row-start-1 inline-block ${inClass}`}>
              {nextChar === ' ' ? '\u00A0' : nextChar}
            </span>
          </span>
        );
      })}
    </span>
  );
}
