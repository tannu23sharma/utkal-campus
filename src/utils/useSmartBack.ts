import { useCallback } from 'react';
import { useLocation, useNavigate } from '@/lib/navigation';

export function useSmartBack(
  fallbackPath = '/',
  _options?: { preferFallback?: boolean }
) {
  const navigate = useNavigate();
  const location = useLocation();

  return useCallback(() => {
    const from = (location.state as { from?: unknown } | null)?.from;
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
