import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/**
 * Loop-free smart-back helper:
 * 1. If location.state?.from is set, returns there with replace: true.
 * 2. If preferFallback is true, navigates directly to fallbackPath with replace: true.
 * 3. Otherwise pops genuine in-app history (idx > 0) or replaces to fallbackPath.
 */
export function useSmartBack(fallbackPath = '/', { preferFallback = false } = {}) {
    const navigate = useNavigate();
    const location = useLocation();

    return useCallback(() => {
        const from = location.state?.from;
        if (typeof from === 'string' && from.startsWith('/')) {
            navigate(from, { replace: true });
            return;
        }
        if (preferFallback) {
            navigate(fallbackPath, { replace: true });
            return;
        }
        const idx = window.history.state?.idx;
        if (typeof idx === 'number' && idx > 0) {
            navigate(-1);
        } else {
            navigate(fallbackPath, { replace: true });
        }
    }, [navigate, location.state, fallbackPath, preferFallback]);
}
