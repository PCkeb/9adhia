import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session as SupabaseSession } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type { Profile } from './types';

interface AuthContextValue {
  profile: Profile | null;
  session: SupabaseSession | null;
  loading: boolean;
  signIn: (email: string, password: string, remember?: boolean) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: string | null }>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (newPassword: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  canEdit: boolean;
  isManager: boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function tryRefreshSession(session: SupabaseSession): Promise<SupabaseSession | null> {
  if (session.expires_at && session.expires_at * 1000 > Date.now() + 60_000) {
    return session;
  }
  const { data, error } = await supabase.auth.refreshSession();
  if (error || !data.session) {
    await supabase.auth.signOut({ scope: 'local' });
    return null;
  }
  return data.session;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [session, setSession] = useState<SupabaseSession | null>(null);
  const [loading, setLoading] = useState(true);
  const profileLoadedRef = useRef<string | null>(null);

  async function loadProfile(userId: string) {
    if (profileLoadedRef.current === userId) {
      setLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      setProfile(null);
      setLoading(false);
      return;
    }

    if (data) {
      profileLoadedRef.current = userId;
      setProfile(data as Profile);
    } else {
      const { data: created } = await supabase
        .from('profiles')
        .insert({ id: userId, role: 'employee' })
        .select('*')
        .maybeSingle();
      if (created) {
        profileLoadedRef.current = userId;
        setProfile(created as Profile);
      }
    }
    setLoading(false);
  }

  useEffect(() => {
    let mounted = true;

    async function initSession() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!mounted) return;
      if (!session) {
        setLoading(false);
        return;
      }
      const refreshed = await tryRefreshSession(session);
      if (!mounted) return;
      if (refreshed) {
        setSession(refreshed);
        await loadProfile(refreshed.user.id);
      } else {
        setSession(null);
        setProfile(null);
        setLoading(false);
      }
    }

    initSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (!mounted) return;
      if (event === 'SIGNED_OUT') {
        setSession(null);
        setProfile(null);
        setLoading(false);
        return;
      }
      if (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN') {
        setSession(newSession);
        if (newSession) {
          (async () => { await loadProfile(newSession.user.id); })();
        }
        return;
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  async function signIn(email: string, password: string, remember = true) {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
      options: { persistSession: remember },
    });
    return { error: error?.message ?? null };
  }

  async function signUp(email: string, password: string, fullName: string) {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    return { error: error?.message ?? null };
  }

  async function resetPassword(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });
    return { error: error?.message ?? null };
  }

  async function updatePassword(newPassword: string) {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    return { error: error?.message ?? null };
  }

  async function signOut() {
    await supabase.auth.signOut();
    profileLoadedRef.current = null;
    setProfile(null);
    setSession(null);
  }

  const canEdit = profile?.role === 'manager' || profile?.role === 'employee';
  const isManager = profile?.role === 'manager';

  return (
    <AuthContext.Provider value={{ profile, session, loading, signIn, signUp, resetPassword, updatePassword, signOut, canEdit, isManager }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
