'use client';

import type { CSSProperties, MouseEventHandler, ReactNode } from 'react';
import {
  sharedTransitionName,
  useSharedTransition,
} from '@/hooks/useSharedTransition';

export interface SharedCardProps {
  sharedId: string | number;
  to: string;
  state?: unknown;
  className?: string;
  onClick?: MouseEventHandler<HTMLElement>;
  children: ReactNode;
}

export function SharedCard({
  sharedId,
  to,
  state,
  className = '',
  onClick,
  children,
}: SharedCardProps) {
  const { navigateWithTransition } = useSharedTransition();

  const style: CSSProperties = {
    viewTransitionName: sharedTransitionName('card', sharedId),
  };

  return (
    <article
      style={style}
      className={className}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented) {
          navigateWithTransition(to, state ? { state } : undefined);
        }
      }}
    >
      {children}
    </article>
  );
}

export function sharedImageStyle(sharedId: string | number): CSSProperties {
  return {
    viewTransitionName: sharedTransitionName('image', sharedId),
  };
}

export function sharedTitleStyle(sharedId: string | number): CSSProperties {
  return {
    viewTransitionName: sharedTransitionName('title', sharedId),
  };
}
