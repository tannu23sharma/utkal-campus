'use client';

import { useEffect, useRef, useState } from 'react';
import { CloseCircleLinearIcon } from '@solar-icons/react';
import type { CropRatio, CropTransform } from '@/utils/cropImageTo3x4';

export interface PostImageCropModalProps {
  src: string;
  initialTransform?: CropTransform;
  onCancel: () => void;
  onSave: (transform: CropTransform) => void;
}

export default function PostImageCropModal({
  src,
  initialTransform = { zoom: 1, offsetX: 0, offsetY: 0, ratio: '3:4' },
  onCancel,
  onSave,
}: PostImageCropModalProps) {
  const [ratio, setRatio] = useState<CropRatio>(initialTransform.ratio || '3:4');
  const [zoom, setZoom] = useState(initialTransform.zoom);
  const [offsetX, setOffsetX] = useState(initialTransform.offsetX);
  const [offsetY, setOffsetY] = useState(initialTransform.offsetY);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const lastTapRef = useRef<number>(0);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    baseOffsetX: number;
    baseOffsetY: number;
  } | null>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onCancel]);

  const clampOffset = (val: number, z: number) => {
    const max = Math.max(0, (z - 1) / (2 * z));
    return Math.min(max, Math.max(-max, val));
  };

  const getPinchDistance = () => {
    const pts = Array.from(pointersRef.current.values());
    if (pts.length < 2) return 0;
    const dx = pts[0].x - pts[1].x;
    const dy = pts[0].y - pts[1].y;
    return Math.hypot(dx, dy);
  };

  const handleZoomChange = (nextZoom: number) => {
    const clamped = Math.min(3, Math.max(1, nextZoom));
    setZoom(clamped);
    setOffsetX((ox) => clampOffset(ox, clamped));
    setOffsetY((oy) => clampOffset(oy, clamped));
  };

  const isAdjusted = zoom > 1.001 || Math.abs(offsetX) > 0.001 || Math.abs(offsetY) > 0.001;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Crop photo"
      className="fixed inset-0 z-50 bg-slate-950 text-slate-100 flex flex-col select-none"
    >
      <header className="shrink-0 h-14 px-4 flex items-center justify-between max-w-3xl w-full mx-auto">
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel crop"
          className="w-10 h-10 -ml-2 flex items-center justify-center rounded-full text-slate-300 hover:text-white hover:bg-slate-800/80 transition"
        >
          <CloseCircleLinearIcon className="w-5 h-5" />
        </button>
        <span className="text-sm font-semibold text-slate-100">Crop photo</span>
        <button
          type="button"
          onClick={() => onSave({ zoom, offsetX, offsetY, ratio })}
          className="h-8 px-4 rounded-full text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 transition"
        >
          Done
        </button>
      </header>

      <div className="flex-1 min-h-0 flex items-center justify-center p-4 sm:p-8 overflow-hidden">
        <div
          ref={frameRef}
          className={`relative w-full ${
            ratio === '1:1'
              ? 'max-w-[min(88vw,60dvh)] aspect-square'
              : 'max-w-[min(82vw,45dvh)] aspect-[3/4]'
          } rounded-2xl overflow-hidden bg-slate-900 touch-none cursor-grab active:cursor-grabbing`}
          onWheel={(e) => {
            e.preventDefault();
            handleZoomChange(zoom - e.deltaY * 0.002);
          }}
          onDoubleClick={() => handleZoomChange(zoom > 1.2 ? 1 : 2)}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (pointersRef.current.size === 1) {
              const now = Date.now();
              if (now - lastTapRef.current < 280) {
                lastTapRef.current = 0;
                handleZoomChange(zoom > 1.2 ? 1 : 2);
                return;
              }
              lastTapRef.current = now;
              dragRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                baseOffsetX: offsetX,
                baseOffsetY: offsetY,
              };
              pinchStartRef.current = null;
            } else if (pointersRef.current.size === 2) {
              dragRef.current = null;
              pinchStartRef.current = { dist: getPinchDistance(), zoom };
            }
          }}
          onPointerMove={(e) => {
            if (!pointersRef.current.has(e.pointerId)) return;
            pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (pointersRef.current.size === 2 && pinchStartRef.current) {
              const dist = getPinchDistance();
              if (pinchStartRef.current.dist > 0) {
                handleZoomChange(
                  pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist)
                );
              }
              return;
            }
            const d = dragRef.current;
            if (!d) return;
            const rect = frameRef.current?.getBoundingClientRect();
            const width = rect?.width || 300;
            const height = rect?.height || 400;
            const dx = (e.clientX - d.startX) / width;
            const dy = (e.clientY - d.startY) / height;
            setOffsetX(clampOffset(d.baseOffsetX + dx, zoom));
            setOffsetY(clampOffset(d.baseOffsetY + dy, zoom));
          }}
          onPointerUp={(e) => {
            pointersRef.current.delete(e.pointerId);
            if (pointersRef.current.size < 2) {
              pinchStartRef.current = null;
            }
            if (pointersRef.current.size === 0) {
              dragRef.current = null;
            }
          }}
          onPointerCancel={(e) => {
            pointersRef.current.delete(e.pointerId);
            pinchStartRef.current = null;
            dragRef.current = null;
          }}
        >
          <img
            src={src}
            alt="Crop preview"
            draggable={false}
            style={{
              transform: `scale(${zoom}) translate(${offsetX * 100}%, ${offsetY * 100}%)`,
            }}
            className="w-full h-full object-cover pointer-events-none select-none"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3"
          >
            <div className="border-r border-b border-white/20" />
            <div className="border-r border-b border-white/20" />
            <div className="border-b border-white/20" />
            <div className="border-r border-b border-white/20" />
            <div className="border-r border-b border-white/20" />
            <div className="border-b border-white/20" />
            <div className="border-r border-white/20" />
            <div className="border-r border-white/20" />
            <div />
          </div>
        </div>
      </div>

      <footer className="shrink-0 px-6 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] max-w-md w-full mx-auto flex flex-col items-center gap-3">
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span>Pinch to zoom · Drag to reposition</span>
          {isAdjusted && (
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setOffsetX(0);
                setOffsetY(0);
              }}
              className="font-semibold text-indigo-400 hover:text-indigo-300 transition"
            >
              Reset
            </button>
          )}
        </div>

        <div
          role="radiogroup"
          aria-label="Aspect ratio"
          className="inline-flex items-center gap-1 p-1 rounded-full bg-slate-900"
        >
          {(['3:4', '1:1'] as CropRatio[]).map((r) => {
            const active = ratio === r;
            return (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setRatio(r)}
                className={`h-8 px-4 rounded-full text-xs font-semibold transition ${
                  active
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {r === '1:1' ? 'Square' : '3:4'}
              </button>
            );
          })}
        </div>
      </footer>
    </div>
  );
}
