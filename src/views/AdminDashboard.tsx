'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDismiss } from '../hooks/useDismiss';
import {
  AltArrowLeftLinearIcon,
  HamburgerMenuLinearIcon,
  MenuDotsLinearIcon,
} from '@solar-icons/react';
import ConfirmModal from '@/components/ConfirmModal';
import { useToast } from '@/context/ToastContext';
import api from '@/lib/apiClient';
import { useNavigate } from '@/lib/navigation';
import { clearFeedCache } from '@/utils/feedCache';
import { formatRelativeTime } from '@/utils/formatTime';

type SectionId = 'overview' | 'users' | 'roles' | 'content' | 'controls' | 'audit';
type ContentTab = 'posts' | 'announcements' | 'resources' | 'lost-found' | 'comments';

interface OverviewStats {
  users: number;
  posts: number;
  announcements: number;
  lostFound: number;
  resources: number;
  comments: number;
  restricted: number;
  banned?: number;
}

interface OverviewResponse {
  role: string;
  stats: OverviewStats;
}

interface AdminUserRow {
  id: number;
  fullName: string;
  username: string | null;
  email: string;
  role: string;
  status: string;
  department: string | null;
  course: string | null;
  createdAt: string;
}

interface UsersResponse {
  users: AdminUserRow[];
}

interface AdminContentItem {
  id: number;
  publicId?: string | null;
  postId?: number;
  category?: string;
  targetType: 'post' | 'comment' | 'resource';
  title: string | null;
  preview: string;
  authorName: string;
  authorUsername: string | null;
  isRestricted: boolean;
  createdAt: string;
}

interface ContentResponse {
  items: AdminContentItem[];
}

interface ControlsResponse {
  pausePosting: boolean;
}

interface AuditLogItem {
  id: number;
  actorName: string;
  actorRole: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  targetLabel: string | null;
  reason: string | null;
  createdAt: string;
}

interface AuditResponse {
  logs: AuditLogItem[];
}

const CONTENT_TABS: { id: ContentTab; label: string }[] = [
  { id: 'posts', label: 'Posts' },
  { id: 'announcements', label: 'Announcements' },
  { id: 'resources', label: 'Resources' },
  { id: 'lost-found', label: 'Lost & Found' },
  { id: 'comments', label: 'Comments' },
];

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateVerificationCode(): string {
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const toast = useToast();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [section, setSection] = useState<SectionId>('overview');

  const [role, setRole] = useState<string | null>(null);
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [denied, setDenied] = useState(false);
  const [loadingOverview, setLoadingOverview] = useState(true);

  const [userQuery, setUserQuery] = useState('');
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AdminUserRow | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const closeUserMenu = useCallback(() => setUserMenuOpen(false), []);
  const userMenuRef = useDismiss<HTMLDivElement>(userMenuOpen, closeUserMenu, { closeOnScroll: true });
  const [userBusy, setUserBusy] = useState(false);
  const [confirmUserAction, setConfirmUserAction] = useState<{
    type: 'dismiss' | 'restore' | 'ban' | 'unban' | 'delete';
    user: AdminUserRow;
  } | null>(null);

  const [roleEmailQuery, setRoleEmailQuery] = useState('');
  const [roleTarget, setRoleTarget] = useState<AdminUserRow | null>(null);
  const [nextRole, setNextRole] = useState<'USER' | 'MODERATOR' | 'ADMIN'>('MODERATOR');
  const [verifyCode, setVerifyCode] = useState<string>(() => generateVerificationCode());
  const [verifyInput, setVerifyInput] = useState('');
  const [roleBusy, setRoleBusy] = useState(false);

  const [contentTab, setContentTab] = useState<ContentTab>('posts');
  const [contentQuery, setContentQuery] = useState('');
  const [contentList, setContentList] = useState<AdminContentItem[]>([]);
  const [loadingContent, setLoadingContent] = useState(false);
  const [busyContentId, setBusyContentId] = useState<number | null>(null);
  const [pendingDeleteContent, setPendingDeleteContent] =
    useState<AdminContentItem | null>(null);
  const [deletingContent, setDeletingContent] = useState(false);

  const [pausePosting, setPausePosting] = useState(false);
  const [controlsBusy, setControlsBusy] = useState(false);

  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);

  const isAdmin = role === 'ADMIN';

  const refreshOverview = async () => {
    try {
      const res = await api.get<OverviewResponse>('/admin/overview');
      setRole(res.data.role);
      setStats(res.data.stats);
      setDenied(false);
    } catch {
      setDenied(true);
    } finally {
      setLoadingOverview(false);
    }
  };

  const refreshUsers = async (q = '') => {
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      const res = await api.get<UsersResponse>(`/admin/users?${params.toString()}`);
      setUsers(Array.isArray(res.data.users) ? res.data.users : []);
    } catch {
    }
  };

  useEffect(() => {
    let active = true;
    api
      .get<OverviewResponse>('/admin/overview')
      .then((res) => {
        if (!active) return;
        const payload = res.data;
        setRole(payload.role);
        setStats(payload.stats);
        setDenied(false);
      })
      .catch(() => {
        if (!active) return;
        setDenied(true);
      })
      .finally(() => {
        if (!active) return;
        setLoadingOverview(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (denied || !stats || (section !== 'users' && section !== 'roles')) return;
    let active = true;
    const timer = setTimeout(() => {
      setLoadingUsers(true);
      const q = section === 'users' ? userQuery.trim() : '';
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      api
        .get<UsersResponse>(`/admin/users?${params.toString()}`)
        .then((res) => {
          if (!active) return;
          setUsers(Array.isArray(res.data.users) ? res.data.users : []);
        })
        .catch(() => {
          if (!active) return;
          setUsers([]);
        })
        .finally(() => {
          if (!active) return;
          setLoadingUsers(false);
        });
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [denied, stats, section, userQuery]);

  useEffect(() => {
    if (denied || !stats || section !== 'content') return;
    let active = true;
    const timer = setTimeout(() => {
      setLoadingContent(true);
      const params = new URLSearchParams({ type: contentTab });
      if (contentQuery.trim()) params.set('q', contentQuery.trim());
      api
        .get<ContentResponse>(`/admin/content?${params.toString()}`)
        .then((res) => {
          if (!active) return;
          setContentList(Array.isArray(res.data.items) ? res.data.items : []);
        })
        .catch(() => {
          if (!active) return;
          setContentList([]);
        })
        .finally(() => {
          if (!active) return;
          setLoadingContent(false);
        });
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [denied, stats, section, contentTab, contentQuery]);

  useEffect(() => {
    if (!isAdmin || section !== 'controls') return;
    let active = true;
    api
      .get<ControlsResponse>('/admin/controls')
      .then((res) => {
        if (!active) return;
        setPausePosting(Boolean(res.data.pausePosting));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAdmin, section]);

  useEffect(() => {
    if (!isAdmin || section !== 'audit') return;
    let active = true;
    setLoadingAudit(true);
    api
      .get<AuditResponse>('/admin/audit')
      .then((res) => {
        if (!active) return;
        setAuditLogs(Array.isArray(res.data.logs) ? res.data.logs : []);
      })
      .catch(() => {
        if (!active) return;
        setAuditLogs([]);
      })
      .finally(() => {
        if (!active) return;
        setLoadingAudit(false);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, section]);

  const privilegedUsers = useMemo(
    () => users.filter((u) => u.role === 'ADMIN' || u.role === 'MODERATOR'),
    [users]
  );

  const matchedRoleUser = useMemo(() => {
    const q = roleEmailQuery.trim().toLowerCase();
    if (!q) return null;
    return (
      users.find((u) => u.email.toLowerCase() === q) ||
      users.find((u) => u.email.toLowerCase().includes(q)) ||
      null
    );
  }, [users, roleEmailQuery]);

  const activeRoleTarget = roleTarget || matchedRoleUser;
  const codeMatches =
    verifyInput.trim().toUpperCase() === verifyCode.toUpperCase();
  const canSubmitRoleChange = Boolean(
    activeRoleTarget &&
      activeRoleTarget.role !== nextRole &&
      codeMatches &&
      !roleBusy
  );

  const handleToggleRestrict = async (item: AdminContentItem) => {
    setBusyContentId(item.id);
    const nextRestricted = !item.isRestricted;
    try {
      await api.patch('/admin/restrict', {
        targetType: item.targetType,
        id: item.id,
        restricted: nextRestricted,
      });
      setContentList((prev) =>
        prev.map((row) =>
          row.id === item.id && row.targetType === item.targetType
            ? { ...row, isRestricted: nextRestricted }
            : row
        )
      );
      clearFeedCache();
      refreshOverview();
      toast.success(nextRestricted ? 'Hidden.' : 'Visible again.');
    } catch {
      toast.error("Couldn't update that item.");
    } finally {
      setBusyContentId(null);
    }
  };

  const handleConfirmDeleteContent = async () => {
    if (!pendingDeleteContent) return;
    setDeletingContent(true);
    try {
      if (pendingDeleteContent.targetType === 'post') {
        await api.delete(
          `/posts/${pendingDeleteContent.publicId || pendingDeleteContent.id}`
        );
      } else if (pendingDeleteContent.targetType === 'comment') {
        await api.delete(`/posts/comments/${pendingDeleteContent.id}`);
      } else {
        await api.delete(
          `/resources/${pendingDeleteContent.publicId || pendingDeleteContent.id}`
        );
      }
      setContentList((prev) =>
        prev.filter(
          (row) =>
            !(
              row.id === pendingDeleteContent.id &&
              row.targetType === pendingDeleteContent.targetType
            )
        )
      );
      clearFeedCache();
      setPendingDeleteContent(null);
      refreshOverview();
      toast.success('Deleted.');
    } catch {
      toast.error("Couldn't delete that item.");
    } finally {
      setDeletingContent(false);
    }
  };

  const handleUserAction = async (
    target: AdminUserRow,
    action: 'dismiss' | 'restore' | 'ban' | 'unban'
  ) => {
    setUserBusy(true);
    try {
      await api.patch(`/admin/users/${target.id}`, { action });
      const updated: AdminUserRow = {
        ...target,
        status:
          action === 'dismiss'
            ? 'DISMISSED'
            : action === 'ban'
              ? 'BANNED'
              : 'ACTIVE',
      };
      setUsers((prev) => prev.map((u) => (u.id === target.id ? updated : u)));
      setSelectedUser(updated);
      setConfirmUserAction(null);
      refreshOverview();
      toast.success('Updated.');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      toast.error(msg || "Couldn't update account.");
    } finally {
      setUserBusy(false);
    }
  };

  const handleDeleteUser = async (target: AdminUserRow) => {
    setUserBusy(true);
    try {
      await api.delete(`/admin/users/${target.id}`);
      setUsers((prev) => prev.filter((u) => u.id !== target.id));
      setSelectedUser(null);
      setConfirmUserAction(null);
      refreshOverview();
      toast.success('Account deleted.');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      toast.error(msg || "Couldn't delete account.");
    } finally {
      setUserBusy(false);
    }
  };

  const handleConfirmRoleChange = async () => {
    if (!activeRoleTarget || !canSubmitRoleChange) return;
    setRoleBusy(true);
    try {
      await api.patch(`/admin/users/${activeRoleTarget.id}`, {
        action: 'assign_role',
        role: nextRole,
      });
      toast.success('Role updated.');
      setVerifyInput('');
      setVerifyCode(generateVerificationCode());
      setRoleTarget(null);
      setRoleEmailQuery('');
      await refreshUsers('');
      refreshOverview();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      toast.error(msg || "Couldn't update role.");
    } finally {
      setRoleBusy(false);
    }
  };

  const handleTogglePausePosting = async () => {
    setControlsBusy(true);
    const nextValue = !pausePosting;
    try {
      await api.patch('/admin/controls', { pausePosting: nextValue });
      setPausePosting(nextValue);
      toast.success(nextValue ? 'Posting paused.' : 'Posting resumed.');
    } catch {
      toast.error("Couldn't update setting.");
    } finally {
      setControlsBusy(false);
    }
  };

  if (loadingOverview) {
    return (
      <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 p-6 animate-pulse">
        <div className="max-w-4xl mx-auto h-8 w-40 rounded bg-slate-200 dark:bg-slate-800" />
      </div>
    );
  }

  if (denied || !stats) {
    return (
      <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center px-4">
        <div className="text-center space-y-3 max-w-sm">
          <h1 className="text-lg font-semibold">
            You don&apos;t have access to this page.
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Only admins and moderators can open this area.
          </p>
          <button
            type="button"
            onClick={() => navigate('/posts')}
            className="px-4 py-2 rounded-full text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition"
          >
            Back to Campus
          </button>
        </div>
      </div>
    );
  }

  const navItems: { id: SectionId; label: string; adminOnly?: boolean }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'users', label: 'Users' },
    { id: 'roles', label: 'Roles', adminOnly: true },
    { id: 'content', label: 'Content' },
    { id: 'controls', label: 'Controls', adminOnly: true },
    { id: 'audit', label: 'Audit Log', adminOnly: true },
  ];

  const visibleNav = navItems.filter((n) => !n.adminOnly || isAdmin);

  const statCards = [
    { label: 'Users', value: stats.users },
    { label: 'Posts', value: stats.posts },
    { label: 'Announcements', value: stats.announcements },
    { label: 'Resources', value: stats.resources },
    { label: 'Lost & Found', value: stats.lostFound },
    { label: 'Hidden', value: stats.restricted },
    { label: 'Banned', value: stats.banned ?? 0 },
  ];

  const selectSection = (next: SectionId) => {
    setSection(next);
    setDrawerOpen(false);
    setSelectedUser(null);
    setUserMenuOpen(false);
  };

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      <aside className="hidden md:flex md:w-56 md:flex-col border-r border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 p-4 gap-1 shrink-0">
        <button
          type="button"
          onClick={() => navigate('/posts')}
          className="inline-flex items-center gap-1.5 px-2.5 py-2 mb-3 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white"
        >
          <AltArrowLeftLinearIcon className="w-4 h-4 shrink-0" />
          <span>Admin</span>
        </button>
        {visibleNav.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => selectSection(n.id)}
            className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium transition ${
              section === n.id
                ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {n.label}
          </button>
        ))}
      </aside>

      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="w-60 h-full bg-white dark:bg-slate-900 p-4 space-y-1 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => navigate('/posts')}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 mb-3 text-sm font-semibold"
            >
              <AltArrowLeftLinearIcon className="w-4 h-4 shrink-0" />
              <span>Admin</span>
            </button>
            {visibleNav.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => selectSection(n.id)}
                className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  section === n.id
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {n.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-10 h-14 px-4 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur border-b border-slate-200/70 dark:border-slate-800/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="md:hidden p-2 -ml-2 rounded-full hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <HamburgerMenuLinearIcon className="w-5 h-5" />
            </button>
            <h1 className="text-base font-bold capitalize truncate">
              {section === 'audit' ? 'Audit Log' : section}
            </h1>
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 shrink-0">
            {isAdmin ? 'Admin' : 'Moderator'}
          </span>
        </header>

        <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-5 space-y-5">
          {section === 'overview' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {statCards.map((card) => (
                <div
                  key={card.label}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-4 space-y-1 shadow-xs"
                >
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {card.label}
                  </p>
                  <p className="text-2xl font-bold tabular-nums tracking-tight">
                    {card.value}
                  </p>
                </div>
              ))}
            </div>
          )}

          {section === 'roles' && isAdmin && (
            <div className="space-y-6">
              <div className="space-y-2.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Admins &amp; Moderators
                </h2>
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 divide-y divide-slate-100 dark:divide-slate-800/80">
                  {privilegedUsers.length === 0 ? (
                    <p className="p-4 text-sm text-slate-500">None yet.</p>
                  ) : (
                    privilegedUsers.map((u) => (
                      <div
                        key={u.id}
                        className="p-4 flex items-center justify-between gap-3 min-w-0"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">
                            {u.fullName}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {u.email}
                          </p>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 shrink-0">
                          {u.role}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-5 space-y-4">
                <h2 className="text-sm font-semibold">Change User Role</h2>
                <input
                  type="email"
                  value={roleEmailQuery}
                  onChange={(e) => {
                    setRoleEmailQuery(e.target.value);
                    setRoleTarget(null);
                    setVerifyInput('');
                  }}
                  placeholder="Search user by email..."
                  className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />

                {activeRoleTarget && (
                  <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <p className="text-sm font-semibold">
                        {activeRoleTarget.fullName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 break-all">
                        {activeRoleTarget.email} · Current: {activeRoleTarget.role}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {(['USER', 'MODERATOR', 'ADMIN'] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setNextRole(r)}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                            nextRole === r
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800">
                        <span className="font-mono text-base font-bold tracking-[0.2em] select-all">
                          {verifyCode}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setVerifyCode(generateVerificationCode());
                            setVerifyInput('');
                          }}
                          className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                          New code
                        </button>
                      </div>
                      <input
                        type="text"
                        value={verifyInput}
                        onChange={(e) => setVerifyInput(e.target.value)}
                        placeholder="Type the code above to confirm"
                        className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={!canSubmitRoleChange}
                      onClick={handleConfirmRoleChange}
                      className="w-full sm:w-auto px-5 py-2.5 rounded-full text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-40 disabled:cursor-not-allowed transition"
                    >
                      {roleBusy ? 'Updating...' : 'Change Role'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {section === 'users' && (
            <div className="space-y-4">
              {selectedUser ? (
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedUser(null);
                        setUserMenuOpen(false);
                      }}
                      className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      Back to users
                    </button>
                    {isAdmin && (
                      <div ref={userMenuRef} className="relative">
                        <button
                          type="button"
                          onClick={() => setUserMenuOpen((o) => !o)}
                          aria-label="User actions"
                          className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <MenuDotsLinearIcon className="w-4 h-4 rotate-90" />
                        </button>
                        {userMenuOpen && (
                          <div className="absolute right-0 mt-1 w-44 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-20 py-1 text-xs">
                            {selectedUser.status === 'DISMISSED' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setUserMenuOpen(false);
                                  setConfirmUserAction({
                                    type: 'restore',
                                    user: selectedUser,
                                  });
                                }}
                                className="w-full text-left px-3.5 py-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                              >
                                Restore account
                              </button>
                            ) : (
                              selectedUser.status === 'ACTIVE' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setUserMenuOpen(false);
                                    setConfirmUserAction({
                                      type: 'dismiss',
                                      user: selectedUser,
                                    });
                                  }}
                                  className="w-full text-left px-3.5 py-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                                >
                                  Dismiss / Restrict
                                </button>
                              )
                            )}
                            {selectedUser.status === 'BANNED' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setUserMenuOpen(false);
                                  setConfirmUserAction({
                                    type: 'unban',
                                    user: selectedUser,
                                  });
                                }}
                                className="w-full text-left px-3.5 py-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                              >
                                Unban email
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setUserMenuOpen(false);
                                  setConfirmUserAction({
                                    type: 'ban',
                                    user: selectedUser,
                                  });
                                }}
                                className="w-full text-left px-3.5 py-2 text-rose-600 dark:text-rose-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                              >
                                Ban email
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setUserMenuOpen(false);
                                setConfirmUserAction({
                                  type: 'delete',
                                  user: selectedUser,
                                });
                              }}
                              className="w-full text-left px-3.5 py-2 text-rose-600 dark:text-rose-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                            >
                              Delete Account
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-lg font-bold">{selectedUser.fullName}</h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400 break-all">
                      {selectedUser.email}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {[selectedUser.course, selectedUser.department]
                        .filter(Boolean)
                        .join(' · ') || 'No course set'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold">
                      {selectedUser.role}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold">
                      {selectedUser.status}
                    </span>
                  </div>
                </div>
              ) : (
                <>
                  <input
                    type="search"
                    value={userQuery}
                    onChange={(e) => setUserQuery(e.target.value)}
                    placeholder="Search name, email, or course..."
                    className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                  />
                  {loadingUsers ? (
                    <div className="space-y-2 animate-pulse">
                      {[0, 1, 2].map((i) => (
                        <div
                          key={i}
                          className="h-16 rounded-2xl bg-slate-200/70 dark:bg-slate-900"
                        />
                      ))}
                    </div>
                  ) : users.length === 0 ? (
                    <p className="py-10 text-center text-sm text-slate-500">
                      Nothing found.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {users.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => setSelectedUser(u)}
                          className="w-full text-left bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">
                              {u.fullName}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {u.email}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800">
                              {u.role}
                            </span>
                            {u.status !== 'ACTIVE' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
                                {u.status}
                              </span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {section === 'content' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {CONTENT_TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setContentTab(t.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 transition ${
                      contentTab === t.id
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <input
                type="search"
                value={contentQuery}
                onChange={(e) => setContentQuery(e.target.value)}
                placeholder="Search content or author..."
                className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
              {loadingContent ? (
                <div className="space-y-2.5 animate-pulse">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-24 rounded-2xl bg-slate-200/70 dark:bg-slate-900"
                    />
                  ))}
                </div>
              ) : contentList.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  Nothing found.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {contentList.map((item) => (
                    <article
                      key={`${item.targetType}-${item.id}`}
                      className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-4 space-y-2"
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold truncate">
                          {item.authorName}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                        {item.isRestricted && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            Hidden
                          </span>
                        )}
                      </div>
                      {item.title && (
                        <p className="text-sm font-semibold break-words">
                          {item.title}
                        </p>
                      )}
                      <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2 break-words">
                        {item.preview}
                      </p>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={busyContentId === item.id}
                          onClick={() => handleToggleRestrict(item)}
                          className="px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-50"
                        >
                          {item.isRestricted ? 'Restore' : 'Hide'}
                        </button>
                        <button
                          type="button"
                          disabled={busyContentId === item.id}
                          onClick={() => setPendingDeleteContent(item)}
                          className="px-3 py-1.5 rounded-full text-xs font-medium bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 disabled:opacity-50"
                        >
                          Delete
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === 'controls' && isAdmin && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-5 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold">Pause Posting</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Temporarily stops regular users from creating new posts, resources, or comments.
                </p>
              </div>
              <button
                type="button"
                disabled={controlsBusy}
                onClick={handleTogglePausePosting}
                className={`px-4 py-2 rounded-full text-xs font-semibold shrink-0 transition disabled:opacity-50 ${
                  pausePosting
                    ? 'bg-rose-600 text-white hover:bg-rose-700'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {pausePosting ? 'Paused' : 'Active'}
              </button>
            </div>
          )}

          {section === 'audit' && isAdmin && (
            <div className="space-y-2">
              {loadingAudit ? (
                <div className="space-y-2 animate-pulse">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-16 rounded-2xl bg-slate-200/70 dark:bg-slate-900"
                    />
                  ))}
                </div>
              ) : auditLogs.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  No audit entries yet.
                </p>
              ) : (
                auditLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-4 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-semibold">
                        {entry.actorName} ({entry.actorRole})
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatRelativeTime(entry.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-200">
                      {entry.action}
                      {entry.targetLabel ? ` — ${entry.targetLabel}` : ''}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </main>
      </div>

      <ConfirmModal
        isOpen={Boolean(pendingDeleteContent)}
        title="Delete this item?"
        message="This removes it permanently and notifies the author."
        cancelLabel="Keep"
        confirmLabel="Delete"
        destructive
        loading={deletingContent}
        onCancel={() => setPendingDeleteContent(null)}
        onConfirm={handleConfirmDeleteContent}
      />

      <ConfirmModal
        isOpen={Boolean(confirmUserAction)}
        title={
          confirmUserAction?.type === 'ban'
            ? 'Ban this account?'
            : confirmUserAction?.type === 'unban'
              ? 'Unban this email?'
              : confirmUserAction?.type === 'dismiss'
                ? 'Dismiss this account?'
                : confirmUserAction?.type === 'restore'
                  ? 'Restore this account?'
                  : 'Delete this account?'
        }
        message={
          confirmUserAction
            ? `${confirmUserAction.user.fullName} (${confirmUserAction.user.email}) — ${
                confirmUserAction.type === 'ban'
                  ? 'This blocks the user and adds their email to the blocklist.'
                  : confirmUserAction.type === 'unban'
                    ? 'This removes their email from the blocklist and restores access.'
                    : confirmUserAction.type === 'dismiss'
                      ? 'This temporarily disables account access without deleting history.'
                      : confirmUserAction.type === 'restore'
                        ? 'This restores account access.'
                        : 'This permanently removes the account and all of their posts, comments, and files.'
              }`
            : ''
        }
        cancelLabel="Cancel"
        confirmLabel={
          confirmUserAction?.type === 'ban'
            ? 'Ban'
            : confirmUserAction?.type === 'unban'
              ? 'Unban'
              : confirmUserAction?.type === 'dismiss'
                ? 'Dismiss'
                : confirmUserAction?.type === 'restore'
                  ? 'Restore'
                  : 'Delete'
        }
        destructive={
          confirmUserAction?.type === 'ban' ||
          confirmUserAction?.type === 'delete'
        }
        loading={userBusy}
        onCancel={() => setConfirmUserAction(null)}
        onConfirm={() => {
          if (!confirmUserAction) return;
          if (confirmUserAction.type === 'delete') {
            handleDeleteUser(confirmUserAction.user);
          } else {
            handleUserAction(confirmUserAction.user, confirmUserAction.type);
          }
        }}
      />
    </div>
  );
}
