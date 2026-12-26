import axios from 'axios';
import { normalizeApiError } from '../utils/errorCatalog';
import { clearAuthSession } from '../utils/authSession';

const api = axios.create({
    baseURL: '/api',
    timeout: 15000,
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        const safe = normalizeApiError(error);
        error.safeError = safe;
        if (error.response) {
            const original =
                error.response.data && typeof error.response.data === 'object'
                    ? error.response.data
                    : {};
            error.response.data = {
                ...original,
                code: original.code || safe.code,
                message: safe.message,
                error: safe.message,
            };
            const reqUrl = error.config?.url || '';
            if (
                error.response.status === 401 &&
                !reqUrl.includes('/auth/') &&
                typeof window !== 'undefined'
            ) {
                clearAuthSession();
                const path = window.location.pathname;
                if (!['/login', '/register', '/confirm-email', '/oauth2/callback'].includes(path)) {
                    window.location.replace('/login');
                }
            }
        }
        return Promise.reject(error);
    }
);

export default api;
