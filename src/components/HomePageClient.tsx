'use client';

import ProtectedGate from '@/components/ProtectedGate';
import Home from '@/views/Home';

export default function HomePageClient() {
  return (
    <ProtectedGate>
      <Home />
    </ProtectedGate>
  );
}
