'use client';

import { useEffect, useRef, useState } from 'react';
import { Link } from '@/lib/navigation';
import {
  Book2LinearIcon,
  BoxMinimalisticLinearIcon,
} from '@solar-icons/react';
import Home from '@/views/Home';
import ThemeToggle from './ThemeToggle';
import PublicFooter from './PublicFooter';
import { NoticeIcon, PostIcon } from './icons';

const SECTIONS = [
  {
    name: 'Feed',
    detail: 'Questions, discussions, and threads from students.',
    Icon: PostIcon,
  },
  {
    name: 'Notices',
    detail: 'University and department announcements.',
    Icon: NoticeIcon,
  },
  {
    name: 'Academics',
    detail: 'Notes, previous year papers, and syllabi by course.',
    Icon: Book2LinearIcon,
  },
  {
    name: 'Claim Desk',
    detail: 'Lost and found items around campus.',
    Icon: BoxMinimalisticLinearIcon,
  },
];

const BASE_SPEED = 36;

function InteractiveMarquee() {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const offsetRef = useRef(0);
  const velocityRef = useRef(-BASE_SPEED);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const lastTimeRef = useRef(0);

  useEffect(() => {
    let rafId = 0;
    let prevTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - prevTime) / 1000);
      prevTime = now;

      const track = trackRef.current;
      if (track) {
        const halfWidth = track.scrollWidth / 2;
        if (!draggingRef.current) {
          const target = -BASE_SPEED;
          velocityRef.current += (target - velocityRef.current) * Math.min(1, dt * 3.5);
          offsetRef.current += velocityRef.current * dt;
        }
        if (halfWidth > 0) {
          if (offsetRef.current <= -halfWidth) {
            offsetRef.current += halfWidth;
          } else if (offsetRef.current > 0) {
            offsetRef.current -= halfWidth;
          }
        }
        track.style.transform = `translate3d(${offsetRef.current}px, 0, 0)`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <section
      className="w-full overflow-hidden select-none touch-pan-y cursor-grab active:cursor-grabbing"
      onPointerDown={(e) => {
        draggingRef.current = true;
        lastXRef.current = e.clientX;
        lastTimeRef.current = performance.now();
        velocityRef.current = 0;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        const now = performance.now();
        const dx = e.clientX - lastXRef.current;
        const dt = Math.max(0.008, (now - lastTimeRef.current) / 1000);
        offsetRef.current += dx;
        velocityRef.current = Math.max(-1400, Math.min(1400, dx / dt));
        lastXRef.current = e.clientX;
        lastTimeRef.current = now;
      }}
      onPointerUp={(e) => {
        if (!draggingRef.current) return;
        draggingRef.current = false;
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
      }}
    >
      <div ref={trackRef} className="flex w-max gap-4 px-2 will-change-transform">
        {[...SECTIONS, ...SECTIONS].map(({ name, detail, Icon }, idx) => (
          <div
            key={`${name}-${idx}`}
            className="w-52 sm:w-56 shrink-0 rounded-2xl bg-white dark:bg-slate-900 p-4 flex flex-col gap-2"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-sm font-semibold">{name}</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {detail}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function PublicLanding() {
  const [hasToken, setHasToken] = useState<boolean | null>(null);

  useEffect(() => {
    try {
      setHasToken(Boolean(localStorage.getItem('token')));
    } catch {
      setHasToken(false);
    }
  }, []);

  if (hasToken === null) {
    return <div className="min-h-dvh bg-slate-50 dark:bg-slate-950" />;
  }

  if (hasToken) {
    return <Home />;
  }

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col overflow-x-hidden">
      <header className="w-full max-w-2xl mx-auto px-4 h-14 flex items-center justify-between gap-4 select-none">
        <div className="flex items-center gap-2 min-h-[40px]">
          <img
            src="/logo-light.png"
            alt="Utkal Campus"
            className="h-5 w-auto object-contain shrink-0 dark:hidden"
          />
          <img
            src="/logo-dark.png"
            alt="Utkal Campus"
            className="h-5 w-auto object-contain shrink-0 hidden dark:block"
          />
          <span className="text-sm font-bold tracking-tight">Utkal Campus</span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link
            to="/login"
            className="h-8 px-3.5 rounded-full inline-flex items-center justify-center text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition"
          >
            Sign in
          </Link>
        </div>
      </header>

      <main className="flex-1 w-full py-16 sm:py-24 flex flex-col gap-14">
        <section className="w-full max-w-2xl mx-auto px-5 space-y-4">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
            Utkal Campus
          </h1>
          <p className="text-[15px] sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-lg">
            A community space for Utkal University students to follow notices,
            discuss coursework, share notes, and report lost items.
          </p>
          <div className="pt-2 select-none">
            <Link
              to="/login"
              className="h-10 px-5 rounded-full inline-flex items-center justify-center text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition"
            >
              Continue to sign in
            </Link>
          </div>
        </section>

        <InteractiveMarquee />
      </main>

      <PublicFooter />
    </div>
  );
}
