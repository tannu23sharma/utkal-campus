import { useEffect, useRef, useState } from 'react';
import { AltArrowLeftLinearIcon, CropLinearIcon, TrashBinTrashLinearIcon } from '@solar-icons/react';
import ConfirmModal from './ConfirmModal';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Fullscreen gallery-style image viewer with optional Crop, Upload, and Remove controls.
 * Supports 1:1 circular guide (type="avatar") and 3:1 banner guide (type="banner").
 */
export default function ImageGalleryModal({
    isOpen,
    onClose,
    imageUrl,
    type = 'avatar', // 'avatar' | 'banner'
    canEdit = true,
    onSave,
    onRemove,
}) {
    const [mode, setMode] = useState('view'); // 'view' | 'crop'
    const [draftUrl, setDraftUrl] = useState('');
    const [error, setError] = useState('');
    const [confirmRemove, setConfirmRemove] = useState(false);

    // Cropper state
    const [zoom, setZoom] = useState(1);
    const [rotation, setRotation] = useState(0);
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const pointersRef = useRef(new Map());
    const gestureRef = useRef(null);
    const imgRef = useRef(null);
    const fileInputRef = useRef(null);

    const isAvatar = type === 'avatar';
    const title = isAvatar ? 'Profile Photo' : 'Background Image';

    useEffect(() => {
        if (!isOpen) return;
        setMode('view');
        setDraftUrl('');
        setError('');
        setConfirmRemove(false);
        setZoom(1);
        setOffset({ x: 0, y: 0 });
    }, [isOpen, imageUrl]);

    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const handleFileChange = (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setError('');

        if (!ALLOWED_TYPES.includes(file.type)) {
            setError('Please select a JPG, PNG, or WebP image.');
            return;
        }
        if (file.size > MAX_FILE_SIZE) {
            setError('Image must be under 5MB.');
            return;
        }

        const reader = new FileReader();
        reader.onload = () => {
            setDraftUrl(reader.result);
            setZoom(1);
            setRotation(0);
            setOffset({ x: 0, y: 0 });
            setMode('crop');
        };
        reader.readAsDataURL(file);
    };

    const handleStartCropExisting = () => {
        if (!imageUrl) return;
        setError('');
        setDraftUrl(imageUrl);
        setZoom(1);
        setRotation(0);
        setOffset({ x: 0, y: 0 });
        setMode('crop');
    };

    const clampOffset = (nextOffset, nextZoom) => {
        const previewW = isAvatar ? 280 : 360;
        const previewH = isAvatar ? 280 : 120;
        const img = imgRef.current;
        if (!img || !img.naturalWidth || !img.naturalHeight) return nextOffset;
        const renderedW = previewW * nextZoom;
        const renderedH = (previewW * (img.naturalHeight / img.naturalWidth)) * nextZoom;
        const maxX = Math.max(0, (renderedW - previewW) / 2);
        const maxY = Math.max(0, (renderedH - previewH) / 2);
        return {
            x: Math.min(maxX, Math.max(-maxX, nextOffset.x)),
            y: Math.min(maxY, Math.max(-maxY, nextOffset.y)),
        };
    };

    const getTwoPointerMetrics = (pts) => {
        const [a, b] = pts;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        return {
            dist: Math.hypot(dx, dy),
            angle: (Math.atan2(dy, dx) * 180) / Math.PI,
            cx: (a.x + b.x) / 2,
            cy: (a.y + b.y) / 2,
        };
    };

    const handlePointerDown = (e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const pts = Array.from(pointersRef.current.values());
        if (pts.length === 1) {
            gestureRef.current = {
                type: 'pan',
                startX: pts[0].x - offset.x,
                startY: pts[0].y - offset.y,
            };
        } else if (pts.length >= 2) {
            const m = getTwoPointerMetrics(pts);
            gestureRef.current = {
                type: 'pinch',
                startDist: m.dist || 1,
                startAngle: m.angle,
                startZoom: zoom,
                startRotation: rotation,
                startCx: m.cx,
                startCy: m.cy,
                startOffsetX: offset.x,
                startOffsetY: offset.y,
            };
        }
    };

    const handlePointerMove = (e) => {
        if (!pointersRef.current.has(e.pointerId)) return;
        pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const pts = Array.from(pointersRef.current.values());
        const g = gestureRef.current;
        if (!g) return;

        if (pts.length === 1 && g.type === 'pan') {
            setOffset(
                clampOffset(
                    {
                        x: pts[0].x - g.startX,
                        y: pts[0].y - g.startY,
                    },
                    zoom
                )
            );
        } else if (pts.length >= 2 && g.type === 'pinch') {
            const m = getTwoPointerMetrics(pts);
            const nextZoom = Math.min(5, Math.max(1, g.startZoom * (m.dist / g.startDist)));
            const nextRotation = g.startRotation + (m.angle - g.startAngle);
            setZoom(nextZoom);
            setRotation(nextRotation);
            setOffset(
                clampOffset(
                    {
                        x: g.startOffsetX + (m.cx - g.startCx),
                        y: g.startOffsetY + (m.cy - g.startCy),
                    },
                    nextZoom
                )
            );
        }
    };

    const handlePointerUp = (e) => {
        pointersRef.current.delete(e.pointerId);
        const pts = Array.from(pointersRef.current.values());
        if (pts.length === 1) {
            gestureRef.current = {
                type: 'pan',
                startX: pts[0].x - offset.x,
                startY: pts[0].y - offset.y,
            };
        } else if (pts.length === 0) {
            gestureRef.current = null;
        }
    };

    const handleWheel = (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.08 : 0.92;
        setZoom((z) => {
            const nextZoom = Math.min(5, Math.max(1, z * factor));
            setOffset((o) => clampOffset(o, nextZoom));
            return nextZoom;
        });
    };

    const handleApplyCrop = () => {
        const img = imgRef.current;
        if (!img) return;

        const outW = isAvatar ? 512 : 1200;
        const outH = isAvatar ? 512 : 400;
        const previewW = isAvatar ? 280 : 360;
        const previewH = isAvatar ? 280 : 120;

        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');

        // Fill dark background in case image doesn't cover edges
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, outW, outH);

        // Compute base scale so image covers the preview box at zoom=1
        const baseScale = Math.max(previewW / img.naturalWidth, previewH / img.naturalHeight);
        const totalScale = baseScale * zoom;
        const ratio = outW / previewW;

        const drawW = img.naturalWidth * totalScale * ratio;
        const drawH = img.naturalHeight * totalScale * ratio;

        try {
            ctx.save();
            ctx.translate(outW / 2 + offset.x * ratio, outH / 2 + offset.y * ratio);
            ctx.rotate((rotation * Math.PI) / 180);
            ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
            ctx.restore();
            const resultUrl = canvas.toDataURL('image/jpeg', 0.88);
            onSave(resultUrl);
            setMode('view');
            setDraftUrl('');
        } catch {
            setError('Unable to crop this image due to browser security restrictions.');
        }
    };

    const activeSrc = mode === 'crop' ? draftUrl : imageUrl;

    return (
        <div
            className="fixed inset-0 z-50 bg-black/92 backdrop-blur-sm flex flex-col select-none"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
            role="dialog"
            aria-modal="true"
            aria-label={title}
        >
            {/* Top Bar */}
            <div className="flex items-center justify-between px-4 py-3 text-white">
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Back"
                    className="w-10 h-10 rounded-full flex items-center justify-center bg-white/10 hover:bg-white/20 transition"
                >
                    <AltArrowLeftLinearIcon className="w-4 h-4" />
                </button>
                <span className="text-sm font-semibold tracking-wide">{title}</span>
                {canEdit && imageUrl && mode !== 'crop' ? (
                    <div className="flex items-center gap-1">
                        <button
                            type="button"
                            onClick={handleStartCropExisting}
                            aria-label="Crop photo"
                            className="w-10 h-10 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition"
                        >
                            <CropLinearIcon className="w-4 h-4" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setConfirmRemove(true)}
                            aria-label="Remove photo"
                            className="w-10 h-10 rounded-full flex items-center justify-center text-rose-400 hover:text-rose-300 hover:bg-rose-500/20 transition"
                        >
                            <TrashBinTrashLinearIcon className="w-4 h-4" />
                        </button>
                    </div>
                ) : (
                    <div className="w-16" />
                )}
            </div>

            {/* Inline Error */}
            {error && (
                <div className="mx-auto mt-3 px-4 py-2 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs">
                    {error}
                </div>
            )}

            {/* Center Stage */}
            <div className="flex-1 flex items-center justify-center py-4 overflow-hidden">
                {mode === 'crop' && activeSrc ? (
                    <div
                        className="relative w-full h-[65vh] overflow-hidden flex items-center justify-center cursor-grab active:cursor-grabbing touch-none"
                        onPointerDown={handlePointerDown}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        onPointerCancel={handlePointerUp}
                        onWheel={handleWheel}
                    >
                        <img
                            ref={imgRef}
                            src={activeSrc}
                            alt="Crop preview"
                            crossOrigin="anonymous"
                            draggable={false}
                            className="max-w-none pointer-events-none select-none"
                            style={{
                                transform: `translate(${offset.x}px, ${offset.y}px) rotate(${rotation}deg) scale(${zoom})`,
                                transformOrigin: 'center',
                                width: isAvatar ? '280px' : '360px',
                                height: 'auto',
                            }}
                        />
                        {isAvatar ? (
                            <>
                                <div
                                    className="pointer-events-none absolute w-[280px] h-[280px] border border-white/60"
                                    style={{ boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.55)' }}
                                />
                                <div className="pointer-events-none absolute w-[280px] h-[280px] rounded-full border-2 border-white/85" />
                            </>
                        ) : (
                            <div
                                className="pointer-events-none absolute w-[360px] h-[120px] rounded-xl border-2 border-white/85"
                                style={{ boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.55)' }}
                            />
                        )}
                    </div>
                ) : activeSrc ? (
                    <img
                        src={activeSrc}
                        alt={title}
                        className="w-full max-h-[75vh] object-contain"
                    />
                ) : (
                    <div className="text-center text-slate-400 py-8">
                        <p className="text-xs text-slate-400">
                            {canEdit ? 'Upload an image below to set one.' : 'No image uploaded.'}
                        </p>
                    </div>
                )}
            </div>

            {/* Bottom Action Bar (Own Profile Only) */}
            {canEdit && (
                <div className="px-4 py-4 bg-black/60 flex flex-wrap items-center justify-center gap-3">
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={handleFileChange}
                    />

                    {mode === 'crop' ? (
                        <>
                            <button
                                type="button"
                                onClick={() => {
                                    setMode('view');
                                    setDraftUrl('');
                                }}
                                className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleApplyCrop}
                                className="px-5 py-2 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition"
                            >
                                Save
                            </button>
                        </>
                    ) : (
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition"
                        >
                            Set new
                        </button>
                    )}
                </div>
            )}

            <ConfirmModal
                isOpen={confirmRemove}
                title={isAvatar ? 'Remove your profile photo?' : 'Remove your background image?'}
                message={
                    isAvatar
                        ? 'Your account will revert to your initials.'
                        : 'Your profile header will revert to the default background.'
                }
                cancelLabel={isAvatar ? 'Keep photo' : 'Keep background'}
                confirmLabel={isAvatar ? 'Delete photo' : 'Delete background'}
                destructive
                onCancel={() => setConfirmRemove(false)}
                onConfirm={() => {
                    onRemove();
                    setConfirmRemove(false);
                }}
            />
        </div>
    );
}
