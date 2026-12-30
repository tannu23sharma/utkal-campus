'use client';

import type { CSSProperties } from 'react';
import { useEffect, useState } from 'react';
import { HeartBoldIcon, HeartLinearIcon } from '@solar-icons/react';
import { playSound } from '@/lib/sounds';

const PARTICLES: Array<{
  dx: string;
  dy: string;
  delay: string;
  size: string;
}> = [
  { dx: '-14px', dy: '-14px', delay: '0ms', size: '5px' },
  { dx: '0px', dy: '-18px', delay: '0ms', size: '6px' },
  { dx: '14px', dy: '-14px', delay: '0ms', size: '5px' },
  { dx: '-16px', dy: '6px', delay: '15ms', size: '4px' },
  { dx: '16px', dy: '6px', delay: '15ms', size: '4px' },
  { dx: '0px', dy: '15px', delay: '20ms', size: '4px' },
];

interface HeartBurstProps {
  liked: boolean;
  className?: string;
}

export default function HeartBurst({
  liked,
  className = 'w-4 h-4 shrink-0',
}: HeartBurstProps) {
  const [prevLiked, setPrevLiked] = useState(liked);
  const [burstTick, setBurstTick] = useState(0);

  if (liked !== prevLiked) {
    setPrevLiked(liked);
    if (liked) {
      setBurstTick((t) => t + 1);
      playSound('engage.like');
    } else if (burstTick !== 0) {
      setBurstTick(0);
    }
  }

  useEffect(() => {
    if (burstTick === 0) return;
    const timer = window.setTimeout(() => setBurstTick(0), 900);
    return () => window.clearTimeout(timer);
  }, [burstTick]);

  return (
    <span className="relative inline-flex items-center justify-center shrink-0">
      {burstTick > 0 && (
        <span
          key={burstTick}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          {PARTICLES.map((p, idx) => (
            <span
              key={idx}
              className="heart-confetti-dot absolute rounded-full bg-rose-500 dark:bg-rose-400"
              style={
                {
                  width: p.size,
                  height: p.size,
                  '--dx': p.dx,
                  '--dy': p.dy,
                  animationDelay: p.delay,
                } as CSSProperties
              }
            />
          ))}
        </span>
      )}
      {liked ? (
        <span className={`relative inline-flex ${burstTick > 0 ? 'heart-pop' : ''}`}>
          <HeartBoldIcon
            className={`${className} ${burstTick > 0 ? 'heart-fill-in' : ''}`}
          />
        </span>
      ) : (
        <HeartLinearIcon className={className} />
      )}
    </span>
  );
}
