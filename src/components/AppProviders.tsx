'use client';

import React, { Suspense } from 'react';
import ErrorBoundary from './ErrorBoundary';
import { ToastProvider } from '../context/ToastContext';
import { PublishQueueProvider } from '../context/PublishQueueContext';

export default function AppProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <PublishQueueProvider>
          <Suspense
            fallback={
              <div className="min-h-dvh bg-slate-50 dark:bg-slate-950" />
            }
          >
            {children}
          </Suspense>
        </PublishQueueProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
