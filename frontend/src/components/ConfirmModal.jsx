import { useEffect } from 'react';

/**
 * Reusable confirmation modal with self-explanatory action buttons.
 */
export default function ConfirmModal({
    isOpen,
    title,
    message,
    cancelLabel = 'Cancel',
    confirmLabel = 'Confirm',
    destructive = false,
    loading = false,
    onCancel,
    onConfirm,
}) {
    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && !loading) {
                onCancel();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, loading, onCancel]);

    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-modal-title"
            onClick={(e) => {
                if (e.target === e.currentTarget && !loading) onCancel();
            }}
        >
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-lg">
                <div>
                    <h3
                        id="confirm-modal-title"
                        className="text-sm font-semibold text-slate-900 dark:text-slate-100"
                    >
                        {title}
                    </h3>
                    {message && (
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                            {message}
                        </p>
                    )}
                </div>

                <div className="mt-5 flex items-center justify-end gap-2">
                    <button
                        type="button"
                        disabled={loading}
                        onClick={onCancel}
                        className="min-h-[40px] px-4 py-2 rounded-full text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition"
                    >
                        {cancelLabel}
                    </button>
                    <button
                        type="button"
                        disabled={loading}
                        onClick={onConfirm}
                        className={`min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold text-white disabled:opacity-50 transition ${
                            destructive
                                ? 'bg-rose-600 hover:bg-rose-700'
                                : 'bg-indigo-600 hover:bg-indigo-700'
                        }`}
                    >
                        {loading ? 'Working...' : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}
