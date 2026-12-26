import { Component } from 'react';

export default class ErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    componentDidCatch(error, errorInfo) {
        console.error('[ErrorBoundary] Uncaught render error:', error, errorInfo);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6 overflow-x-hidden">
                    <div className="text-center space-y-3 max-w-sm w-full">
                        <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
                            Unable to display this view
                        </p>
                        <p className="text-sm text-slate-500 dark:text-slate-400 break-words">
                            Something went wrong. Try reloading or returning home.
                        </p>
                        <div className="flex items-center justify-center gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => {
                                    window.location.href = '/';
                                }}
                                className="px-4 py-2 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold hover:bg-slate-300 dark:hover:bg-slate-700 transition"
                            >
                                Go home
                            </button>
                            <button
                                type="button"
                                onClick={() => window.location.reload()}
                                className="px-4 py-2 rounded-full bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-500 transition"
                            >
                                Reload page
                            </button>
                        </div>
                    </div>
                </div>
            );
        }
        return this.props.children;
    }
}
