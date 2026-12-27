import { useEffect, useRef, useState } from 'react';
import { CloseCircleLinearIcon } from '@solar-icons/react';

interface BlurPhotoProps {
  src: string;
  alt: string;
  className: string;
  draggable?: boolean;
}

function BlurPhoto({ src, alt, className, draggable }: BlurPhotoProps) {
  const [ready, setReady] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setReady(false);
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth > 0) {
      if (typeof img.decode === 'function') {
        img
          .decode()
          .then(() => setReady(true))
          .catch(() => setReady(true));
      } else {
        setReady(true);
      }
    }
  }, [src]);

  const handleLoad = () => {
    const img = imgRef.current;
    if (img && typeof img.decode === 'function') {
      img
        .decode()
        .then(() => setReady(true))
        .catch(() => setReady(true));
    } else {
      setReady(true);
    }
  };

  return (
    <div className="relative w-full h-full bg-slate-200/70 dark:bg-slate-800/70 overflow-hidden">
      <div
        className={`absolute inset-0 bg-gradient-to-br from-slate-200 via-slate-100 to-slate-200 dark:from-slate-800 dark:via-slate-900 dark:to-slate-800 transition-opacity duration-300 ${
          ready ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      />
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        draggable={draggable}
        onLoad={handleLoad}
        className={`${className} transition-all duration-300 ease-out ${
          ready
            ? 'opacity-100 blur-0 scale-100'
            : 'opacity-0 blur-md scale-[1.03]'
        }`}
      />
    </div>
  );
}

interface PostPhotosProps {
  images: string[];
  alt: string;
}

export default function PostPhotos({ images, alt }: PostPhotosProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const count = images.length;

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveIndex(null);
      else if (e.key === 'ArrowRight') {
        setActiveIndex((i) => (i === null ? null : (i + 1) % count));
      } else if (e.key === 'ArrowLeft') {
        setActiveIndex((i) => (i === null ? null : (i - 1 + count) % count));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, count]);

  useEffect(() => {
    if (activeIndex === null || count <= 1) return;
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (nav.connection?.saveData) return;
    const nextIdx = (activeIndex + 1) % count;
    const prevIdx = (activeIndex - 1 + count) % count;
    for (const idx of [nextIdx, prevIdx]) {
      const url = images[idx];
      if (url) {
        const pre = new Image();
        pre.src = url.replace(/^https?:\/\/localhost:8080/, '');
      }
    }
  }, [activeIndex, count, images]);

  if (count === 0) return null;

  const cleaned = images.map((url) =>
    url.replace(/^https?:\/\/localhost:8080/, '')
  );

  const openAt = (e: React.MouseEvent, idx: number) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveIndex(idx);
  };

  return (
    <>
      {count === 1 ? (
        <button
          type="button"
          onClick={(e) => openAt(e, 0)}
          className="mt-3 block max-w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 focus:outline-none min-h-[160px]"
        >
          <BlurPhoto
            src={cleaned[0]}
            alt={alt}
            className="max-h-80 w-auto max-w-full object-cover block"
          />
        </button>
      ) : (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{ WebkitOverflowScrolling: 'touch' }}
          className="mt-3 -ml-14 sm:-ml-15 pl-14 sm:pl-15 scroll-pl-14 sm:scroll-pl-15 -mr-4 sm:-mr-5 pr-4 sm:pr-5 flex gap-2 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-smooth overscroll-x-contain pb-0.5"
        >
          {cleaned.map((src, idx) => (
            <button
              key={`${src}-${idx}`}
              type="button"
              onClick={(e) => openAt(e, idx)}
              className="relative shrink-0 h-60 w-[72%] max-w-[260px] snap-start overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 focus:outline-none"
            >
              <BlurPhoto
                src={src}
                alt={`${alt} ${idx + 1}`}
                className="w-full h-full object-cover block select-none"
              />
            </button>
          ))}
        </div>
      )}

      {activeIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            e.stopPropagation();
            setActiveIndex(null);
          }}
          onTouchStart={(e) => {
            touchStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            const start = touchStartXRef.current;
            const end = e.changedTouches[0]?.clientX ?? null;
            touchStartXRef.current = null;
            if (start === null || end === null || count <= 1) return;
            const delta = end - start;
            if (delta < -40) setActiveIndex((i) => (i === null ? null : (i + 1) % count));
            else if (delta > 40) setActiveIndex((i) => (i === null ? null : (i - 1 + count) % count));
          }}
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActiveIndex(null);
            }}
            aria-label="Close"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition"
          >
            <CloseCircleLinearIcon className="w-5 h-5" />
          </button>

          {count > 1 && (
            <div className="absolute top-5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/50 text-white text-xs font-medium tabular-nums">
              {activeIndex + 1} / {count}
            </div>
          )}

          <img
            src={cleaned[activeIndex]}
            alt={`${alt} ${activeIndex + 1}`}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85dvh] max-w-[92vw] object-contain rounded-lg select-none"
          />
        </div>
      )}
    </>
  );
}
