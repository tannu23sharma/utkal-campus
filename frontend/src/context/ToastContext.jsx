import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const ToastContext = createContext(null);

const DEFAULT_DURATIONS = {
    success: 3200,
    error: 4500,
    warning: 3800,
    info: 3200,
};

const MAX_TOASTS = 4;

const TYPE_STYLES = {
    success: { text: 'text-slate-800 dark:text-slate-100', role: 'status' },
    error: { text: 'text-amber-900 dark:text-amber-200', role: 'alert' },
    warning: { text: 'text-amber-900 dark:text-amber-200', role: 'status' },
    info: { text: 'text-slate-800 dark:text-slate-100', role: 'status' },
};

function SwipeableToast({ toast, style, onDismiss }) {
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const [dragging, setDragging] = useState(false);
    const startRef = useRef(null);

    const handlePointerDown = (e) => {
        if (e.target.closest('button')) return;
        startRef.current = { x: e.clientX, y: e.clientY };
        setDragging(true);
        e.currentTarget.setPointerCapture?.(e.pointerId);
    };

    const handlePointerMove = (e) => {
        if (!startRef.current) return;
        const dx = e.clientX - startRef.current.x;
        const dy = Math.max(0, e.clientY - startRef.current.y);
        setOffset({ x: dx, y: dy });
    };

    const finishDrag = () => {
        if (!startRef.current) return;
        const swiped = Math.abs(offset.x) > 56 || offset.y > 40;
        startRef.current = null;
        setDragging(false);
        if (swiped) {
            onDismiss(toast.id);
        } else {
            setOffset({ x: 0, y: 0 });
        }
    };

    const opacity = Math.max(0.25, 1 - Math.abs(offset.x) / 140 - offset.y / 100);

    return (
        <div
            role={style.role}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            style={{
                transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
                opacity,
                touchAction: 'none',
            }}
            className={`w-fit max-w-full pointer-events-auto select-none cursor-grab active:cursor-grabbing rounded-xl bg-white dark:bg-slate-900 shadow-lg px-3.5 py-2.5 inline-flex items-center gap-3 ${
                dragging ? '' : 'transition-all duration-200'
            }`}
        >
            <span className={`min-w-0 text-[13px] font-medium leading-snug break-words ${style.text}`}>
                {toast.message}
            </span>
            {toast.destructive && toast.action?.label && typeof toast.action?.onClick === 'function' && (
                <button
                    type="button"
                    onClick={() => {
                        toast.action.onClick();
                        onDismiss(toast.id);
                    }}
                    className="shrink-0 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline px-1 py-0.5"
                >
                    {toast.action.label}
                </button>
            )}
        </div>
    );
}

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);
    const timersRef = useRef(new Map());

    const clearTimer = useCallback((id) => {
        const timer = timersRef.current.get(id);
        if (timer) {
            clearTimeout(timer);
            timersRef.current.delete(id);
        }
    }, []);

    const dismiss = useCallback(
        (id) => {
            clearTimer(id);
            setToasts((prev) => prev.filter((t) => t.id !== id));
        },
        [clearTimer]
    );

    const scheduleDismiss = useCallback(
        (id, duration) => {
            clearTimer(id);
            if (duration > 0) {
                const timer = setTimeout(() => {
                    timersRef.current.delete(id);
                    setToasts((prev) => prev.filter((t) => t.id !== id));
                }, duration);
                timersRef.current.set(id, timer);
            }
        },
        [clearTimer]
    );

    const show = useCallback(
        (type, message, options = {}) => {
            const safeMsg = typeof message === 'string' ? message.trim() : String(message || '').trim();
            if (!safeMsg) return null;

            const safeType = TYPE_STYLES[type] ? type : 'info';
            const duration = options.duration ?? DEFAULT_DURATIONS[safeType];

            let targetId = null;
            setToasts((prev) => {
                const existing = prev.find((t) => t.type === safeType && t.message === safeMsg);
                if (existing) {
                    targetId = existing.id;
                    return prev;
                }
                const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
                targetId = id;
                const next = [
                    ...prev,
                    {
                        id,
                        type: safeType,
                        message: safeMsg,
                        destructive: Boolean(options?.destructive),
                        action: options?.destructive ? options?.action || null : null,
                    },
                ];
                if (next.length > MAX_TOASTS) {
                    const evicted = next.slice(0, next.length - MAX_TOASTS);
                    evicted.forEach((t) => clearTimer(t.id));
                    return next.slice(next.length - MAX_TOASTS);
                }
                return next;
            });

            if (targetId) {
                scheduleDismiss(targetId, duration);
            }
            return targetId;
        },
        [clearTimer, scheduleDismiss]
    );

    useEffect(() => {
        const timers = timersRef.current;
        return () => {
            timers.forEach((timer) => clearTimeout(timer));
            timers.clear();
        };
    }, []);

    const api = useMemo(
        () => ({
            success: (msg, opts) => show('success', msg, opts),
            error: (msg, opts) => show('error', msg, opts),
            warning: (msg, opts) => show('warning', msg, opts),
            info: (msg, opts) => show('info', msg, opts),
            dismiss,
        }),
        [show, dismiss]
    );

    const portalTarget = typeof document !== 'undefined' ? document.body : null;

    return (
        <ToastContext.Provider value={api}>
            {children}
            {portalTarget &&
                createPortal(
                    <div
                        aria-live="polite"
                        className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-[100] pointer-events-none flex flex-col items-end gap-2 max-w-[calc(100vw-2rem)] sm:max-w-sm"
                    >
                        {toasts.map((t) => (
                            <SwipeableToast
                                key={t.id}
                                toast={t}
                                style={TYPE_STYLES[t.type] || TYPE_STYLES.info}
                                onDismiss={dismiss}
                            />
                        ))}
                    </div>,
                    portalTarget
                )}
        </ToastContext.Provider>
    );
}

export function useToast() {
    const ctx = useContext(ToastContext);
    if (!ctx) {
        throw new Error('useToast must be used within a ToastProvider');
    }
    return ctx;
}
