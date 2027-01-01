'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  User,
  AtSign,
  Mail,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Quote,
  Link2,
  LogOut,
} from 'lucide-react';
import AppShell from '@/app/components/AppShell';
import SelectDropdown from '@/app/components/SelectDropdown';
import { useUser, quoteMatchesProfile } from '@/app/components/UserContext';
import { ACCOUNT_MEMBERS } from '@/app/lib/constants';
import { supabase } from '@/app/lib/supabase';

const UNLINKED = 'Not linked';

interface QuoteAttributionRow {
  quoted_person?: string | null;
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, profile, loading, updateProfile } = useUser();

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [quotedName, setQuotedName] = useState(UNLINKED);
  const [initializedForId, setInitializedForId] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [matchedQuoteCount, setMatchedQuoteCount] = useState<number | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [loading, user, router]);

  // Hydrate form inputs once when profile loads
  if (profile && initializedForId !== profile.id) {
    setInitializedForId(profile.id);
    setDisplayName(profile.displayName);
    setUsername(profile.username);
    setQuotedName(profile.quotedName || UNLINKED);
  }

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 3500);
    return () => clearTimeout(timer);
  }, [saved]);

  // Live preview of how many archive quotes match the selected linked member
  useEffect(() => {
    if (!profile) return;
    let cancelled = false;

    async function countUserQuotes() {
      const { data, error } = await supabase
        .from('quotes')
        .select('quoted_person');

      if (cancelled || error || !data) return;

      const previewProfile = {
        ...profile!,
        displayName,
        quotedName: quotedName === UNLINKED ? '' : quotedName,
      };

      const count = (data as QuoteAttributionRow[]).filter((row) =>
        quoteMatchesProfile(row.quoted_person, previewProfile)
      ).length;

      setMatchedQuoteCount(count);
    }

    countUserQuotes();
    return () => {
      cancelled = true;
    };
  }, [profile, displayName, quotedName]);

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg('');

    if (!displayName.trim()) {
      setErrorMsg('Display name cannot be empty.');
      return;
    }

    setSaving(true);
    const { error } = await updateProfile({
      displayName: displayName.trim(),
      username: username.trim(),
      quotedName: quotedName === UNLINKED ? '' : quotedName,
    });
    setSaving(false);

    if (error) {
      setErrorMsg(error);
    } else {
      setSaved(true);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    await supabase.auth.signOut();
    router.push('/login');
  }

  if (loading || !profile) {
    return (
      <div className="min-h-screen w-full bg-[#010612] flex items-center justify-center p-4">
        <div className="flex items-center gap-3 px-5 py-3.5 rounded-2xl bg-[#181A39] border border-white/[0.08] text-slate-200 text-sm font-medium shadow-xl">
          <Loader2 size={18} className="animate-spin text-blue-400" />
          <span>Loading profile...</span>
        </div>
      </div>
    );
  }

  const effectiveQuotedName =
    quotedName === UNLINKED ? '' : quotedName;

  return (
    <AppShell>
      <div className="animate-page-enter max-w-3xl mx-auto px-5 sm:px-8 py-7 sm:py-10">
        {/* Header */}
        <div className="mb-7">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/12 border border-blue-400/25 text-blue-300 text-xs font-medium mb-3">
            <User size={13} />
            <span>Account / Profile</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Your Profile
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Manage your display name and link your account to your name in the quote archive.
          </p>
        </div>

        {/* Alerts */}
        <div
          className={`transition-all duration-300 ease-in-out grid ${
            saved
              ? 'grid-rows-[1fr] opacity-100 mb-5'
              : 'grid-rows-[0fr] opacity-0 mb-0 pointer-events-none'
          }`}
        >
          <div className="overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-green-500/15 border border-green-500/35 text-green-300 text-sm font-medium">
              <CheckCircle2 size={18} className="shrink-0 text-green-400" />
              <span>Profile updated successfully!</span>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-3 px-4 py-3 mb-5 rounded-xl bg-red-500/15 border border-red-500/35 text-red-200 text-sm font-medium">
            <AlertCircle size={18} className="shrink-0 text-red-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Identity Summary Banner */}
        <div className="bg-[#121530]/90 border border-white/[0.08] rounded-2xl p-5 sm:p-6 mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_10px_30px_rgba(0,0,0,0.3)]">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-blue-500/20 border border-blue-400/40 text-blue-200 text-lg font-bold flex items-center justify-center shrink-0">
              {profile.initials}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-white truncate">
                {displayName.trim() || profile.displayName}
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 truncate">
                {username.trim() ? `@${username.trim()} · ` : ''}
                {profile.email}
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2.5 self-start sm:self-auto px-3.5 py-2 rounded-xl bg-[#181A39] border border-white/[0.08]">
            <Quote size={15} className="text-yellow-400 shrink-0" />
            <div className="text-xs">
              <span className="font-semibold text-white">
                {matchedQuoteCount === null ? '...' : matchedQuoteCount}
              </span>{' '}
              <span className="text-slate-400">
                matched {matchedQuoteCount === 1 ? 'quote' : 'quotes'}
              </span>
            </div>
          </div>
        </div>

        {/* Profile Form */}
        <form
          onSubmit={handleSave}
          className="bg-[#121530]/90 border border-white/[0.08] rounded-2xl p-5 sm:p-7 shadow-[0_14px_40px_rgba(0,0,0,0.35)] space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="displayName"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5"
              >
                Display Name
              </label>
              <div className="relative">
                <User
                  size={15}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="displayName"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="How your name appears"
                  required
                  className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#202531] border border-[#3A4358] focus:border-blue-400 focus:ring-2 focus:ring-blue-500/25 text-sm text-white placeholder:text-slate-500 focus:outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="username"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5"
              >
                Username
              </label>
              <div className="relative">
                <AtSign
                  size={15}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Your handle"
                  className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#202531] border border-[#3A4358] focus:border-blue-400 focus:ring-2 focus:ring-blue-500/25 text-sm text-white placeholder:text-slate-500 focus:outline-none transition-all"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                type="email"
                value={profile.email}
                disabled
                className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#181A39]/70 border border-white/[0.06] text-sm text-slate-400 cursor-not-allowed"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-white/[0.07]">
            <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              <Link2 size={13} className="text-blue-400" />
              <span>Linked Quote Member</span>
            </label>
            <SelectDropdown
              options={[UNLINKED, ...ACCOUNT_MEMBERS]}
              value={quotedName}
              onChange={setQuotedName}
              placeholder="Choose who you are in The Group"
              accent={effectiveQuotedName ? 'blue' : 'neutral'}
              icon={<User size={15} />}
            />
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              This connects your account to the exact speaker name used in the quote archive so upcoming personal quote counts and stats track your quotes accurately.
            </p>
          </div>

          <div className="pt-4 border-t border-white/[0.07] flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-green-500 hover:bg-green-400 active:scale-[0.99] disabled:opacity-60 disabled:pointer-events-none text-[#04140B] text-sm font-semibold shadow-[0_6px_24px_rgba(34,197,94,0.28)] transition-all cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save size={15} />
                  <span>Save Profile</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Session / Sign Out Card */}
        <div className="mt-5 bg-[#121530]/90 border border-white/[0.08] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_10px_30px_rgba(0,0,0,0.3)]">
          <div>
            <h2 className="text-sm font-semibold text-white">Account Session</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Signed in as <span className="text-slate-200">{profile.email}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="inline-flex items-center justify-center gap-2 self-start sm:self-auto px-4 py-2.5 rounded-xl bg-red-500/12 hover:bg-red-500/22 border border-red-500/35 text-red-200 hover:text-red-100 text-sm font-medium transition-colors cursor-pointer disabled:opacity-60"
          >
            {signingOut ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>Signing out...</span>
              </>
            ) : (
              <>
                <LogOut size={15} />
                <span>Sign Out</span>
              </>
            )}
          </button>
        </div>
      </div>
    </AppShell>
  );
}
