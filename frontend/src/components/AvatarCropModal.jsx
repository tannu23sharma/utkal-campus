import { useEffect, useRef, useState } from 'react';

export default function AvatarCropModal({ imageUrl, onCancel, onSave, saving = false }) {
    const [zoom, setZoom] = useState(1);
    const [rotation, setRotation] = useState(0);
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const pointersRef = useRef(new Map());
    const prevGestureRef = useRef(null);
    const imgRef = useRef(null);

    useEffect(() => {
        document.body.style.overflow = 'hidden';
        const onKeyDown = (e) => {
            if (e.key === 'Escape' && !saving) onCancel();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.body.style.overflow = '';
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [onCancel, saving]);

    const getTwoPointerMetrics = () => {
        const pts = Array.from(pointersRef.current.values());
        if (pts.length < 2) return null;
        const [a, b] = pts;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        return {
            dist: Math.hypot(dx, dy),
            angle: Math.atan2(dy, dx) * (180 / Math.PI),
            cx: (a.x + b.x) / 2,
            cy: (a.y + b.y) / 2,
        };
    };

    const handlePointerDown = (e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointersRef.current.size === 2) {
            prevGestureRef.current = getTwoPointerMetrics();
        }
    };

    const handlePointerMove = (e) => {
        if (!pointersRef.current.has(e.pointerId)) return;
        const prev = pointersRef.current.get(e.pointerId);
        pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (pointersRef.current.size === 1) {
            setOffset((o) => ({
                x: o.x + (e.clientX - prev.x),
                y: o.y + (e.clientY - prev.y),
            }));
        } else if (pointersRef.current.size === 2) {
            const curr = getTwoPointerMetrics();
            const last = prevGestureRef.current;
            if (curr && last) {
                if (last.dist > 0) {
                    const scaleDelta = curr.dist / last.dist;
                    setZoom((z) => Math.min(4, Math.max(1, z * scaleDelta)));
                }
                let angleDelta = curr.angle - last.angle;
                if (angleDelta > 180) angleDelta -= 360;
                if (angleDelta < -180) angleDelta += 360;
                setRotation((r) => r + angleDelta);
                setOffset((o) => ({
                    x: o.x + (curr.cx - last.cx),
                    y: o.y + (curr.cy - last.cy),
                }));
            }
            prevGestureRef.current = curr;
        }
    };

    const handlePointerUp = (e) => {
        pointersRef.current.delete(e.pointerId);
        if (pointersRef.current.size < 2) {
            prevGestureRef.current = null;
        }
    };

    const handleWheel = (e) => {
        e.preventDefault();
        if (e.altKey) {
            setRotation((r) => r + e.deltaY * 0.2);
        } else {
            const factor = e.deltaY < 0 ? 1.06 : 0.94;
            setZoom((z) => Math.min(4, Math.max(1, z * factor)));
        }
    };

    const handleExport = () => {
        const img = imgRef.current;
        if (!img) return;
        const size = 512;
        const viewSize = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const baseScale = Math.max(viewSize / img.naturalWidth, viewSize / img.naturalHeight);
        const totalScale = baseScale * zoom * (size / viewSize);
        const drawW = img.naturalWidth * totalScale;
        const drawH = img.naturalHeight * totalScale;

        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, size, size);
        ctx.save();
        ctx.translate(
            size / 2 + offset.x * (size / viewSize),
            size / 2 + offset.y * (size / viewSize)
        );
        ctx.rotate((rotation * Math.PI) / 180);
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();

        canvas.toBlob(
            (blob) => {
                if (blob) onSave(blob);
            },
            'image/jpeg',
            0.9
        );
    };

    return (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
            <div className="w-full sm:max-w-sm bg-white dark:bg-slate-900 rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-5">
                <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Crop &amp; Rotate
                    </h2>
                    <button
                        type="button"
                        onClick={() => {
                            setZoom(1);
                            setRotation(0);
                            setOffset({ x: 0, y: 0 });
                        }}
                        className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                        Reset
                    </button>
                </div>

                <div
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    onWheel={handleWheel}
                    className="relative w-64 h-64 mx-auto rounded-full overflow-hidden bg-slate-950 touch-none select-none cursor-grab active:cursor-grabbing ring-2 ring-indigo-500/60"
                >
                    <img
                        ref={imgRef}
                        src={imageUrl}
                        alt="Crop preview"
                        draggable={false}
                        style={{
                            transform: `translate(${offset.x}px, ${offset.y}px) rotate(${rotation}deg) scale(${zoom})`,
                        }}
                        className="w-full h-full object-cover pointer-events-none"
                    />
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                        type="button"
                        disabled={saving}
                        onClick={onCancel}
                        className="min-h-[44px] px-4 rounded-full text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        disabled={saving}
                        onClick={handleExport}
                        className="min-h-[44px] px-5 rounded-full text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white transition"
                    >
                        {saving ? 'Saving...' : 'Done'}
                    </button>
                </div>
            </div>
        </div>
    );
}
