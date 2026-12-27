'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import ProtectedGate from '@/components/ProtectedGate';
import api from '@/lib/apiClient';
import { readStorageJson } from '@/utils/storage';

function RedirectOwnProfileInner() {
  const router = useRouter();
  useEffect(() => {
    const stored = readStorageJson<{ username?: string }>('user', {});
    if (stored?.username) {
      router.replace(`/@${encodeURIComponent(stored.username)}`);
      return;
    }
    api
      .get('/profile')
      .then(({ data }) => {
        if (data?.username) {
          localStorage.setItem(
            'user',
            JSON.stringify({ ...stored, id: data.id, username: data.username })
          );
          router.replace(`/@${encodeURIComponent(data.username)}`);
        } else {
          router.replace('/posts');
        }
      })
      .catch(() => router.replace('/posts'));
  }, [router]);

  return <div className="min-h-dvh bg-slate-50 dark:bg-slate-950" />;
}

export default function ProfileRedirectPage() {
  return (
    <ProtectedGate>
      <RedirectOwnProfileInner />
    </ProtectedGate>
  );
}
