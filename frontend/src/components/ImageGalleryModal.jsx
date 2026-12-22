import { useEffect, useRef, useState } from 'react';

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
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const [dragging, setDragging] = useState(false);
    const dragStartRef = useRef({ x: 0, y: 0 });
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
        setOffset({ x: 0, y: 0 });
        setMode('crop');
    };

    const handlePointerDown = (e) => {
        setDragging(true);
        dragStartRef.current = {
            x: e.clientX - offset.x,
            y: e.clientY - offset.y,
        };
    };

    const handlePointerMove = (e) => {
        if (!dragging) return;
        setOffset({
            x: e.clientX - dragStartRef.current.x,
            y: e.clientY - dragStartRef.current.y,
        });
    };

    const handlePointerUp = () => setDragging(false);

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
        const drawX = (outW - drawW) / 2 + offset.x * ratio;
        const drawY = (outH - drawH) / 2 + offset.y * ratio;

        try {
            ctx.drawImage(img, drawX, drawY, drawW, drawH);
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
            <div className="flex items-center justify-between px-4 py-3 text-white border-b border-white/10">
                <button
                    type="button"
                    onClick={onClose}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-sm font-medium transition"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                        <path d="m15 18-6-6 6-6" />
                    </svg>
                    Back
                </button>
                <span className="text-sm font-semibold tracking-wide">{title}</span>
                <div className="w-16" />
            </div>

            {/* Inline Error */}
            {error && (
                <div className="mx-auto mt-3 px-4 py-2 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs">
                    {error}
                </div>
            )}

            {/* Center Stage */}
            <div
                className="flex-1 flex items-center justify-center p-4 overflow-hidden"
                onClick={(e) => {
                    if (e.target === e.currentTarget && mode === 'view') onClose();
                }}
            >
                {mode === 'crop' && activeSrc ? (
                    <div className="flex flex-col items-center gap-4">
                        <div
                            className={`relative overflow-hidden border-2 border-white/80 bg-slate-900 cursor-grab active:cursor-grabbing touch-none ${
                                isAvatar ? 'w-[280px] h-[280px] rounded-full' : 'w-[360px] h-[120px] rounded-xl'
                            }`}
                            onPointerDown={handlePointerDown}
                            onPointerMove={handlePointerMove}
                            onPointerUp={handlePointerUp}
                            onPointerLeave={handlePointerUp}
                        >
                            <img
                                ref={imgRef}
                                src={activeSrc}
                                alt="Crop preview"
                                crossOrigin="anonymous"
                                draggable={false}
                                className="absolute top-1/2 left-1/2 max-w-none pointer-events-none"
                                style={{
                                    transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) scale(${zoom})`,
                                    transformOrigin: 'center',
                                    width: isAvatar ? '280px' : '360px',
                                    height: 'auto',
                                }}
                            />
                        </div>
                        <div className="flex items-center gap-3 text-white text-xs w-64">
                            <span>Zoom</span>
                            <input
                                type="range"
                                min="1"
                                max="3"
                                step="0.05"
                                value={zoom}
                                onChange={(e) => setZoom(parseFloat(e.target.value))}
                                className="flex-1 accent-indigo-500"
                            />
                        </div>
                    </div>
                ) : activeSrc ? (
                    <img
                        src={activeSrc}
                        alt={title}
                        className={`max-h-[70vh] max-w-[92vw] object-contain ${
                            isAvatar ? 'rounded-2xl' : 'rounded-xl'
                        }`}
                    />
                ) : (
                    <div className="text-center text-slate-400 space-y-2">
                        <div
                            className={`mx-auto bg-white/10 border border-white/20 flex items-center justify-center text-white/60 ${
                                isAvatar ? 'w-32 h-32 rounded-full text-3xl' : 'w-64 h-24 rounded-xl text-sm'
                            }`}
                        >
                            {isAvatar ? 'No Photo' : 'No Background Image'}
                        </div>
                        <p className="text-xs text-slate-400">
                            {canEdit ? 'Upload an image below to set one.' : 'No image uploaded.'}
                        </p>
                    </div>
                )}
            </div>

            {/* Bottom Action Bar (Own Profile Only) */}
            {canEdit && (
                <div className="px-4 py-4 border-t border-white/10 bg-black/60 flex flex-wrap items-center justify-center gap-3">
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
                    ) : confirmRemove ? (
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-rose-300 mr-1">Remove {title.toLowerCase()}?</span>
                            <button
                                type="button"
                                onClick={() => {
                                    onRemove();
                                    setConfirmRemove(false);
                                }}
                                className="px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition"
                            >
                                Confirm
                            </button>
                            <button
                                type="button"
                                onClick={() => setConfirmRemove(false)}
                                className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition"
                            >
                                Cancel
                            </button>
                        </div>
                    ) : (
                        <>
                            <button
                                type="button"
                                disabled={!imageUrl}
                                onClick={handleStartCropExisting}
                                className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold transition"
                            >
                                Crop
                            </button>
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition"
                            >
                                Upload / Set new
                            </button>
                            <button
                                type="button"
                                disabled={!imageUrl}
                                onClick={() => setConfirmRemove(true)}
                                className="px-4 py-2 rounded-full bg-rose-600/80 hover:bg-rose-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold transition"
                            >
                                Remove
                            </button>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
