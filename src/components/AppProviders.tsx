'use client';

import React, { Suspense } from 'react';
import ErrorBoundary from './ErrorBoundary';
import { ToastProvider } from '../context/ToastContext';

export default function AppProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <Suspense
          fallback={
            <div className="min-h-dvh bg-slate-50 dark:bg-slate-950" />
          }
        >
          {children}
        </Suspense>
      </ToastProvider>
    </ErrorBoundary>
  );
}
