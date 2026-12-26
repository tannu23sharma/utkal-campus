import { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import api from './api/axios';
import Home from './pages/Home';
import ErrorBoundary from './components/ErrorBoundary';
import { ToastProvider } from './context/ToastContext';
import { readStorageJson } from './utils/storage';

function lazyWithRetry(importer) {
    return lazy(() =>
        importer()
            .then((mod) => {
                sessionStorage.removeItem('utkal_chunk_reloaded');
                return mod;
            })
            .catch((err) => {
                const key = 'utkal_chunk_reloaded';
                if (!sessionStorage.getItem(key)) {
                    sessionStorage.setItem(key, '1');
                    window.location.reload();
                    return new Promise(() => {});
                }
                sessionStorage.removeItem(key);
                throw err;
            })
    );
}

const Login = lazyWithRetry(() => import('./pages/Login'));
const Register = lazyWithRetry(() => import('./pages/Register'));
const CompleteProfile = lazyWithRetry(() => import('./pages/CompleteProfile'));
const ConfirmEmail = lazyWithRetry(() => import('./pages/ConfirmEmail'));
const OAuthCallback = lazyWithRetry(() => import('./pages/OAuthCallback'));
const PostDetail = lazyWithRetry(() => import('./pages/PostDetail'));
const PostReply = lazyWithRetry(() => import('./pages/PostReply'));
const Settings = lazyWithRetry(() => import('./pages/Settings'));
const ChangePassword = lazyWithRetry(() => import('./pages/ChangePassword'));
const CreatePost = lazyWithRetry(() => import('./pages/CreatePost'));
const CreateResource = lazyWithRetry(() => import('./pages/CreateResource'));
const ResourceDetail = lazyWithRetry(() => import('./pages/ResourceDetail'));
const EditProfile = lazyWithRetry(() => import('./pages/EditProfile'));

function ProtectedRoute({ children, requireComplete = true }) {
    const token = localStorage.getItem('token');
    const user = readStorageJson('user', null);

    if (!token) return <Navigate to="/login" replace />;
    if (requireComplete && user && user.profileCompleted === false) {
        return <Navigate to="/complete-profile" replace />;
    }
    return children;
}

function RedirectToOwnProfile() {
    const [target, setTarget] = useState(() => {
        const stored = readStorageJson('user', {});
        return stored.username ? `/@${encodeURIComponent(stored.username)}` : null;
    });

    useEffect(() => {
        if (target) return;
        api.get('/profile')
            .then(({ data }) => {
                if (data?.username) {
                    const stored = readStorageJson('user', {});
                    localStorage.setItem('user', JSON.stringify({ ...stored, id: data.id, username: data.username }));
                    setTarget(`/@${encodeURIComponent(data.username)}`);
                } else {
                    setTarget('RENDER_HOME');
                }
            })
            .catch(() => setTarget('RENDER_HOME'));
    }, [target]);

    if (!target) return null;
    if (target === 'RENDER_HOME') return <Home />;
    return <Navigate to={target} replace />;
}

export default function App() {
    return (
        <ErrorBoundary>
            <ToastProvider>
            <BrowserRouter>
                <Suspense fallback={<div className="min-h-dvh bg-slate-50 dark:bg-slate-950" />}>
                <Routes>
                <Route path="/register" element={<Register />} />
                <Route path="/login" element={<Login />} />
                <Route path="/confirm-email" element={<ConfirmEmail />} />
                <Route path="/oauth2/callback" element={<OAuthCallback />} />
                <Route
                    path="/complete-profile"
                    element={
                        <ProtectedRoute requireComplete={false}>
                            <CompleteProfile />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/"
                    element={
                        <ProtectedRoute>
                            <Home />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/posts"
                    element={
                        <ProtectedRoute>
                            <Home />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/announcements"
                    element={
                        <ProtectedRoute>
                            <Home />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/lost-found"
                    element={
                        <ProtectedRoute>
                            <Home />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/announcements/:id"
                    element={
                        <ProtectedRoute>
                            <PostDetail />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/repository"
                    element={
                        <ProtectedRoute>
                            <Home />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/explore"
                    element={
                        <ProtectedRoute>
                            <Home />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/search"
                    element={
                        <ProtectedRoute>
                            <Home />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/resources"
                    element={
                        <ProtectedRoute>
                            <Home />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/resources/:courseSlug"
                    element={
                        <ProtectedRoute>
                            <Home />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/resources/:courseSlug/:yearSlug"
                    element={
                        <ProtectedRoute>
                            <Home />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/resources/:courseSlug/:yearSlug/:subjectSlug"
                    element={
                        <ProtectedRoute>
                            <Home />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/resources/:courseSlug/:yearSlug/:subjectSlug/:resourceId"
                    element={
                        <ProtectedRoute>
                            <ResourceDetail />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/lost-found/:postId"
                    element={
                        <ProtectedRoute>
                            <PostDetail />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/notifications"
                    element={
                        <ProtectedRoute>
                            <Home />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/posts/:postId"
                    element={
                        <ProtectedRoute>
                            <PostDetail />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/posts/:postId/reply"
                    element={
                        <ProtectedRoute>
                            <PostReply />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/create/post"
                    element={
                        <ProtectedRoute>
                            <CreatePost />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/create/announcement"
                    element={
                        <ProtectedRoute>
                            <CreatePost mode="announcement" />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/create/resource"
                    element={
                        <ProtectedRoute>
                            <CreateResource />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/create/lost-found"
                    element={
                        <ProtectedRoute>
                            <CreatePost mode="lost-found" />
                        </ProtectedRoute>
                    }
                />
                <Route path="/settings" element={<Navigate to="/account/settings" replace />} />
                <Route path="/settings/privacy" element={<Navigate to="/account/settings" replace />} />
                <Route
                    path="/profile"
                    element={
                        <ProtectedRoute>
                            <RedirectToOwnProfile />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/profile/:userId"
                    element={<Navigate to="/posts" replace />}
                />
                <Route path="/auth/login" element={<Login />} />
                <Route path="/auth/register" element={<Register />} />
                <Route
                    path="/me/profile/edit"
                    element={
                        <ProtectedRoute>
                            <EditProfile />
                        </ProtectedRoute>
                    }
                />
                <Route path="/me/settings" element={<Navigate to="/account/settings" replace />} />
                <Route
                    path="/account/settings"
                    element={
                        <ProtectedRoute>
                            <Settings />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/account/security/change-password"
                    element={
                        <ProtectedRoute>
                            <ChangePassword />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/posts/new"
                    element={
                        <ProtectedRoute>
                            <CreatePost />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/announcements/new"
                    element={
                        <ProtectedRoute>
                            <CreatePost mode="announcement" />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/resources/new"
                    element={
                        <ProtectedRoute>
                            <CreateResource />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/lost-found/new"
                    element={
                        <ProtectedRoute>
                            <CreatePost mode="lost-found" />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/profile/edit"
                    element={
                        <ProtectedRoute>
                            <EditProfile />
                        </ProtectedRoute>
                    }
                />
                <Route path="/compose" element={<Navigate to="/create/post" replace />} />
                <Route
                    path="/:username"
                    element={
                        <ProtectedRoute>
                            <Home />
                        </ProtectedRoute>
                    }
                />
            </Routes>
            </Suspense>
            </BrowserRouter>
            </ToastProvider>
        </ErrorBoundary>
    );
}