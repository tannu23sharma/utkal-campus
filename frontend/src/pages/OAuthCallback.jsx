import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api/axios';
import { useToast } from '../context/ToastContext';
import { supabase } from '../lib/supabase';
import { clearAuthSession, setAuthSession } from '../utils/authSession';

const AUTH_INVALID_MESSAGE = "Couldn't sign you in. Please try again.";

export default function OAuthCallback() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const toast = useToast();
    const startedRef = useRef(false);
    const errorCode = searchParams.get('error');
    const code = errorCode ? '' : searchParams.get('code') || '';

    useEffect(() => {
        if (startedRef.current) return;
        startedRef.current = true;

        if (errorCode || !code || !supabase) {
            clearAuthSession();
            toast.error(AUTH_INVALID_MESSAGE);
            navigate('/login', { replace: true });
            return;
        }

        let cancelled = false;
        window.history.replaceState(null, '', window.location.pathname);

        (async () => {
            try {
                clearAuthSession();
                const { data: sessionData, error: exchangeError } =
                    await supabase.auth.exchangeCodeForSession(code);
                const accessToken = sessionData?.session?.access_token;
                if (exchangeError || !accessToken) {
                    if (!cancelled) {
                        toast.error(AUTH_INVALID_MESSAGE);
                        navigate('/login', { replace: true });
                    }
                    return;
                }

                const { data } = await api.post('/auth/supabase', { accessToken });
                if (cancelled) return;
                setAuthSession(data);
                await supabase.auth.signOut({ scope: 'local' });
                navigate(data?.profileCompleted ? '/posts' : '/complete-profile', { replace: true });
            } catch (err) {
                if (cancelled) return;
                clearAuthSession();
                toast.error(err.response?.data?.message || AUTH_INVALID_MESSAGE);
                navigate('/login', { replace: true });
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [errorCode, code, navigate, toast]);

    return <div className="h-dvh bg-slate-50 dark:bg-slate-950 transition-colors" />;
}
