import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import api from './api/axios';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import CompleteProfile from './pages/CompleteProfile';
import ConfirmEmail from './pages/ConfirmEmail';
import OAuthCallback from './pages/OAuthCallback';
import PostDetail from './pages/PostDetail';
import PostReply from './pages/PostReply';
import AnnouncementDetail from './pages/AnnouncementDetail';
import Settings from './pages/Settings';
import ChangePassword from './pages/ChangePassword';
import CreatePost from './pages/CreatePost';
import CreateResource from './pages/CreateResource';
import EditProfile from './pages/EditProfile';
import ErrorBoundary from './components/ErrorBoundary';
import ReportsPage from './pages/ReportsPage';
import BannedPage from './pages/BannedPage';
import { syncBookmarks } from './utils/bookmarks';
import { syncSettings } from './utils/settings';

function WithBookmarks({ children }) {
    const [ready, setReady] = useState(false);
    useEffect(() => {Promise.all([syncBookmarks(), syncSettings()]).finally(() => setReady(true)); }, []);
    return ready ? children : null;
}
function ProtectedRoute({ children, requireComplete = true }) {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || 'null');

    if (!token) return <Navigate to="/login" replace />;
    if (requireComplete && user && user.profileCompleted === false) {
        return <Navigate to="/complete-profile" replace />;
    }
    return <WithBookmarks>{children}</WithBookmarks>;
}

function RedirectToOwnProfile() {
    const [target, setTarget] = useState(() => {
        const stored = JSON.parse(localStorage.getItem('user') || '{}');
        return stored.username ? `/@${encodeURIComponent(stored.username)}` : null;
    });

    useEffect(() => {
        if (target) return;
        api.get('/profile')
            .then(({ data }) => {
                if (data?.username) {
                    const stored = JSON.parse(localStorage.getItem('user') || '{}');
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
            <BrowserRouter>
                <Routes>
                <Route path="/register" element={<Register />} />
                <Route path="/login" element={<Login />} />
                <Route path="/confirm-email" element={<ConfirmEmail />} />
                <Route path="/oauth2/callback" element={<OAuthCallback />} />
                    <Route path="/moderation" element={<ProtectedRoute><ReportsPage /></ProtectedRoute>} />
                <Route
                    path="/complete-profile"
                    element={
                        <ProtectedRoute requireComplete={false}>
                            <CompleteProfile />
                        </ProtectedRoute>
                    }
                />
                    <Route path="/banned" element={<BannedPage />} />
                <Route
                    path="/"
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
                    path="/announcements/:postId"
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
                <Route path="/resources" element={<Navigate to="/" replace />} />
                <Route
                    path="/resources/:dept"
                    element={
                        <ProtectedRoute>
                            <Home />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/resources/:dept/:year"
                    element={
                        <ProtectedRoute>
                            <Home />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/resources/:dept/:year/:subject"
                    element={
                        <ProtectedRoute>
                            <Home />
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
                    element={<Navigate to="/#posts" replace />}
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
        </BrowserRouter>
        </ErrorBoundary>
    );
}