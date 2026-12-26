import { createClient } from '@supabase/supabase-js';

const supabaseUrl =
    import.meta.env.VITE_SUPABASE_URL ||
    (typeof window !== 'undefined' ? window.location.origin : '');

const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';

export const supabase =
    supabaseKey
        ? createClient(supabaseUrl, supabaseKey, {
              auth: {
                  flowType: 'pkce',
                  autoRefreshToken: false,
                  detectSessionInUrl: false,
              },
          })
        : null;
