import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/**
 * Deterministic back navigation:
 * Always navigates explicitly to a predefined parent route (or valid location.state.from
 * when distinct from the current pathname) with replace: true — never navigate(-1).
 */
export function useSmartBack(fallbackPath = '/') {
    const navigate = useNavigate();
    const location = useLocation();

    return useCallback(() => {
        const from = location.state?.from;
        if (
            typeof from === 'string' &&
            from.startsWith('/') &&
            from !== location.pathname
        ) {
            navigate(from, { replace: true });
            return;
        }
        navigate(fallbackPath, { replace: true });
    }, [navigate, location.state, location.pathname, fallbackPath]);
}
