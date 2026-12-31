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

  // Exact match first, then first-word match (e.g. "Zico Smith" -> "Zico")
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

export function buildUserProfile(user: User | null): UserProfile | null {
  if (!user) return null;

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const rawDisplayName =
    (typeof meta.display_name === 'string' && meta.display_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    '';
  const rawUsername =
    typeof meta.username === 'string' ? meta.username.trim() : '';
  const email = user.email ?? '';
  const fallbackName = rawUsername || email.split('@')[0] || 'Member';
  const displayName = rawDisplayName || fallbackName;

  const explicitQuotedName =
    typeof meta.quoted_name === 'string' ? meta.quoted_name.trim() : '';
  const quotedName = explicitQuotedName || inferQuotedName(displayName);

  return {
    id: user.id,
    email,
    displayName,
    username: rawUsername,
    quotedName,
    initials: getInitials(displayName, email),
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
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    setUser(data.user ?? null);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadSession() {
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      setUser(data.session?.user ?? null);
      setLoading(false);
    }

    loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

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

      if (data.user) {
        setUser(data.user);
      }
      return { error: null };
    },
    []
  );

  const profile = buildUserProfile(user);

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
