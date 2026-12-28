'use client';

import { useEffect, useRef, useState } from 'react';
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
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    baseOffsetX: number;
    baseOffsetY: number;
  } | null>(null);
  const draggedOutsideRef = useRef(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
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

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 select-none"
      onPointerDown={(e) => {
        draggedOutsideRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && draggedOutsideRef.current) {
          onCancel();
        }
      }}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 p-4 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-center gap-1.5">
          {(['3:4', '1:1'] as CropRatio[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRatio(r)}
              className={`h-7 px-3 rounded-full text-xs font-semibold transition ${
                ratio === r
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {r === '1:1' ? 'Square' : '3:4'}
            </button>
          ))}
        </div>

        <div
          className={`relative mx-auto w-full max-w-[270px] ${
            ratio === '1:1' ? 'aspect-square' : 'aspect-[3/4]'
          } rounded-xl overflow-hidden bg-slate-950 touch-none cursor-grab active:cursor-grabbing`}
          onWheel={(e) => {
            e.preventDefault();
            setZoom((z) => {
              const next = Math.min(3, Math.max(1, z - e.deltaY * 0.002));
              setOffsetX((ox) => clampOffset(ox, next));
              setOffsetY((oy) => clampOffset(oy, next));
              return next;
            });
          }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (pointersRef.current.size === 1) {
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
                const nextZoom = Math.min(
                  3,
                  Math.max(
                    1,
                    pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist)
                  )
                );
                setZoom(nextZoom);
                setOffsetX((ox) => clampOffset(ox, nextZoom));
                setOffsetY((oy) => clampOffset(oy, nextZoom));
              }
              return;
            }
            const d = dragRef.current;
            if (!d) return;
            const dx = (e.clientX - d.startX) / 270;
            const dy = (e.clientY - d.startY) / 360;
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
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-9 px-4 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-200/70 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSave({ zoom, offsetX, offsetY, ratio })}
            className="h-9 px-4 rounded-full text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition"
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}
