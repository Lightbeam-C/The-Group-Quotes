'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/app/lib/supabase';
import { ACCOUNT_MEMBERS } from '@/app/lib/constants';

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  username: string;
  /** The exact name used in quotes.quoted_person (e.g. "Zico") */
  quotedName: string;
  initials: string;
  /** Authoritative admin flag sourced from public.profiles (never user_metadata) */
  isAdmin: boolean;
}

interface ProfileDbRow {
  id: string;
  email: string | null;
  display_name: string | null;
  username: string | null;
  quoted_name: string | null;
  is_admin: boolean;
}

export interface ProfileUpdateInput {
  displayName: string;
  username: string;
  quotedName: string;
}

interface UserContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  updateProfile: (
    input: ProfileUpdateInput
  ) => Promise<{ error: string | null }>;
  refreshUser: () => Promise<void>;
}

const UserContext = createContext<UserContextValue | undefined>(undefined);

function inferQuotedName(displayName: string): string {
  const cleaned = displayName.trim().toLowerCase();
  if (!cleaned) return '';

  const exact = ACCOUNT_MEMBERS.find((m) => m.toLowerCase() === cleaned);
  if (exact) return exact;

  const firstWord = cleaned.split(/\s+/)[0];
  const byFirstName = ACCOUNT_MEMBERS.find(
    (m) => m.toLowerCase() === firstWord
  );
  return byFirstName ?? '';
}

function getInitials(displayName: string, email: string): string {
  const source = displayName.trim() || email.trim();
  if (!source) return '?';

  const words = source.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function buildUserProfile(
  user: User | null,
  dbRow: ProfileDbRow | null
): UserProfile | null {
  if (!user) return null;

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const rawDisplayName =
    (dbRow?.display_name && dbRow.display_name.trim()) ||
    (typeof meta.display_name === 'string' && meta.display_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    '';
  const rawUsername =
    (dbRow?.username && dbRow.username.trim()) ||
    (typeof meta.username === 'string' ? meta.username.trim() : '');
  const email = user.email ?? dbRow?.email ?? '';
  const fallbackName = rawUsername || email.split('@')[0] || 'Member';
  const displayName = rawDisplayName || fallbackName;

  const explicitQuotedName =
    (dbRow?.quoted_name && dbRow.quoted_name.trim()) ||
    (typeof meta.quoted_name === 'string' ? meta.quoted_name.trim() : '');
  const quotedName = explicitQuotedName || inferQuotedName(displayName);

  return {
    id: user.id,
    email,
    displayName,
    username: rawUsername,
    quotedName,
    initials: getInitials(displayName, email),
    isAdmin: Boolean(dbRow?.is_admin),
  };
}

/**
 * Helper for checking whether a Supabase quote row's `quoted_person` field
 * (single name or pipe-separated dialogue names) belongs to the given user.
 */
export function quoteMatchesProfile(
  quotedPerson: string | null | undefined,
  profile: UserProfile | null
): boolean {
  if (!quotedPerson || !profile) return false;
  const target = (profile.quotedName || profile.displayName).trim().toLowerCase();
  if (!target) return false;

  return quotedPerson
    .split('|')
    .some((person) => person.trim().toLowerCase() === target);
}

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [dbProfile, setDbProfile] = useState<ProfileDbRow | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchDbProfile = useCallback(async (uid: string | null) => {
    if (!uid) {
      setDbProfile(null);
      return;
    }
    const { data } = await supabase
      .from('profiles')
      .select('id, email, display_name, username, quoted_name, is_admin')
      .eq('id', uid)
      .maybeSingle();

    setDbProfile((data as ProfileDbRow | null) ?? null);
  }, []);

  const refreshUser = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    const currentUser = data.user ?? null;
    setUser(currentUser);
    await fetchDbProfile(currentUser?.id ?? null);
    setLoading(false);
  }, [fetchDbProfile]);

  useEffect(() => {
    let active = true;

    async function loadSession() {
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      const currentUser = data.session?.user ?? null;
      setUser(currentUser);
      if (currentUser) {
        const { data: row } = await supabase
          .from('profiles')
          .select('id, email, display_name, username, quoted_name, is_admin')
          .eq('id', currentUser.id)
          .maybeSingle();
        if (active) {
          setDbProfile((row as ProfileDbRow | null) ?? null);
        }
      } else {
        setDbProfile(null);
      }
      if (active) setLoading(false);
    }

    loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      if (currentUser) {
        void fetchDbProfile(currentUser.id).finally(() => {
          if (active) setLoading(false);
        });
      } else {
        setDbProfile(null);
        setLoading(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [fetchDbProfile]);

  const updateProfile = useCallback(
    async (input: ProfileUpdateInput): Promise<{ error: string | null }> => {
      const trimmedDisplay = input.displayName.trim();
      const trimmedUsername = input.username.trim();
      const trimmedQuoted = input.quotedName.trim();

      const { data, error } = await supabase.auth.updateUser({
        data: {
          display_name: trimmedDisplay,
          name: trimmedDisplay,
          username: trimmedUsername,
          quoted_name: trimmedQuoted,
        },
      });

      if (error) {
        return { error: error.message };
      }

      const updatedUser = data.user ?? user;
      if (updatedUser) {
        setUser(updatedUser);
        const { data: updatedRow } = await supabase
          .from('profiles')
          .update({
            display_name: trimmedDisplay,
            username: trimmedUsername || null,
            quoted_name: trimmedQuoted || null,
          })
          .eq('id', updatedUser.id)
          .select('id, email, display_name, username, quoted_name, is_admin')
          .maybeSingle();

        if (updatedRow) {
          setDbProfile(updatedRow as ProfileDbRow);
        }
      }
      return { error: null };
    },
    [user]
  );

  const profile = buildUserProfile(user, dbProfile);

  return (
    <UserContext.Provider
      value={{ user, profile, loading, updateProfile, refreshUser }}
    >
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const ctx = useContext(UserContext);
  if (!ctx) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return ctx;
}
