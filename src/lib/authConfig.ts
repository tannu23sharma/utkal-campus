import type { Provider } from '@supabase/supabase-js';

export type AuthProviderId = 'google' | 'github' | 'microsoft';

export interface AuthProviderConfig {
  id: AuthProviderId;
  supabaseId: Provider;
  name: string;
  enabled: boolean;
  showOnLogin: boolean;
}

export const AUTH_PROVIDERS: readonly AuthProviderConfig[] = [
  {
    id: 'google',
    supabaseId: 'google',
    name: 'Google',
    enabled: true,
    showOnLogin: true,
  },
  {
    id: 'github',
    supabaseId: 'github',
    name: 'GitHub',
    enabled: true,
    showOnLogin: true,
  },
  {
    id: 'microsoft',
    supabaseId: 'azure',
    name: 'Microsoft',
    enabled: false,
    showOnLogin: false,
  },
] as const;

export function getAuthProvider(
  id: string
): AuthProviderConfig | undefined {
  return AUTH_PROVIDERS.find((p) => p.id === id);
}

export function isAuthProviderEnabled(id: string): boolean {
  return Boolean(getAuthProvider(id)?.enabled);
}
