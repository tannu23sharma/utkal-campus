'use client';

import ProtectedGate from '@/components/ProtectedGate';
import CompleteProfile from '@/views/CompleteProfile';

export default function CompleteProfilePage() {
  return (
    <ProtectedGate>
      <CompleteProfile />
    </ProtectedGate>
  );
}
