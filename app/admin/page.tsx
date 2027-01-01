'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Shield,
  ShieldCheck,
  ShieldOff,
  Users,
  Trash2,
  History,
  Crown,
  Award,
  RotateCcw,
  RefreshCw,
  Loader2,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ArrowLeft,
  ExternalLink,
  User,
} from 'lucide-react';
import AppShell from '@/app/components/AppShell';
import SelectDropdown from '@/app/components/SelectDropdown';
import { useUser } from '@/app/components/UserContext';
import { supabase } from '@/app/lib/supabase';
import { ACCOUNT_MEMBERS, MONTHS, formatSpeakerName } from '@/app/lib/constants';
import { replaceDoubleQuotesWithApostrophes } from '@/app/lib/quoteFormatting';

type AdminTab = 'users' | 'trash' | 'edits' | 'honors';

interface ProfileRecord {
  id: string;
  email: string | null;
  display_name: string | null;
  username: string | null;
  quoted_name: string | null;
  is_admin: boolean;
  created_at: string;
}

interface HistoryRecord {
  id: string;
  quote_id: string;
  action: 'deleted' | 'edited';
  quoted_person: string | null;
  quote: string | null;
  type: string | null;
  month: string | null;
  year: number | null;
  'contender?': boolean;
  'QOTM?': boolean;
  original_created_at: string | null;
  new_quoted_person: string | null;
  new_quote: string | null;
  new_type: string | null;
  new_month: string | null;
  new_year: number | null;
  new_contender: boolean | null;
  new_qotm: boolean | null;
  changed_by: string | null;
  changed_by_name: string | null;
  created_at: string;
  expires_at: string;
  restored_at: string | null;
}

interface HonorQuoteRecord {
  id: string;
  quoted_person: string | null;
  quote: string | null;
  type: string | null;
  month: string | null;
  year: number | null;
  'QOTM?': boolean;
  'contender?': boolean;
}

const UNLINKED = 'Not linked';

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function getDaysRemaining(expiresAt: string): number {
  const diffMs = Date.parse(expiresAt) - Date.now();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

function formatQuoteSnippet(
  quote: string | null,
  person: string | null
): { isMulti: boolean; lines: { text: string; person: string }[] } {
  const texts = (quote ?? '')
    .split('|')
    .map((t) => replaceDoubleQuotesWithApostrophes(t.trim()));
  const people = (person ?? '').split('|').map((p) => p.trim());
  const count = Math.max(texts.length, people.length, 1);
  const lines = Array.from({ length: count }, (_, i) => ({
    text: texts[i] ?? '',
    person: formatSpeakerName(people[i]),
  })).filter((l) => l.text !== '');

  return { isMulti: lines.length > 1, lines };
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const { user, profile, loading: authLoading, refreshUser } = useUser();

  const [activeTab, setActiveTab] = useState<AdminTab>('users');
  const [profiles, setProfiles] = useState<ProfileRecord[]>([]);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [honors, setHonors] = useState<HonorQuoteRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showRestored, setShowRestored] = useState(false);
  const [confirmEmptyTrash, setConfirmEmptyTrash] = useState(false);
  const [emptyingTrash, setEmptyingTrash] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!banner) return;
    const timer = setTimeout(() => setBanner(''), 4000);
    return () => clearTimeout(timer);
  }, [banner]);

  const loadAdminData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setDataLoading(true);
    setErrorMsg('');

    const nowIso = new Date().toISOString();

    const [profilesRes, historyRes, honorsRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, email, display_name, username, quoted_name, is_admin, created_at')
        .order('is_admin', { ascending: false })
        .order('created_at', { ascending: true }),
      supabase
        .from('quote_history')
        .select('*')
        .gt('expires_at', nowIso)
        .order('created_at', { ascending: false }),
      supabase
        .from('quotes')
        .select('id, quoted_person, quote, type, month, year, "QOTM?", "contender?"')
        .or('"QOTM?".eq.true,"contender?".eq.true'),
    ]);

    if (profilesRes.error) {
      setErrorMsg(profilesRes.error.message);
    } else {
      setProfiles((profilesRes.data as ProfileRecord[]) ?? []);
    }

    if (historyRes.error) {
      setErrorMsg((prev) => prev || historyRes.error.message);
    } else {
      setHistory((historyRes.data as HistoryRecord[]) ?? []);
    }

    if (honorsRes.error) {
      setErrorMsg((prev) => prev || honorsRes.error.message);
    } else {
      setHonors((honorsRes.data as HonorQuoteRecord[]) ?? []);
    }

    setDataLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    if (!profile?.isAdmin) return;
    let cancelled = false;

    async function init() {
      const nowIso = new Date().toISOString();
      const [profilesRes, historyRes, honorsRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('id, email, display_name, username, quoted_name, is_admin, created_at')
          .order('is_admin', { ascending: false })
          .order('created_at', { ascending: true }),
        supabase
          .from('quote_history')
          .select('*')
          .gt('expires_at', nowIso)
          .order('created_at', { ascending: false }),
        supabase
          .from('quotes')
          .select('id, quoted_person, quote, type, month, year, "QOTM?", "contender?"')
          .or('"QOTM?".eq.true,"contender?".eq.true'),
      ]);

      if (cancelled) return;

      if (profilesRes.error) setErrorMsg(profilesRes.error.message);
      else setProfiles((profilesRes.data as ProfileRecord[]) ?? []);

      if (historyRes.error) setErrorMsg((prev) => prev || historyRes.error.message);
      else setHistory((historyRes.data as HistoryRecord[]) ?? []);

      if (honorsRes.error) setErrorMsg((prev) => prev || honorsRes.error.message);
      else setHonors((honorsRes.data as HonorQuoteRecord[]) ?? []);

      setDataLoading(false);
    }

    init();
    return () => {
      cancelled = true;
    };
  }, [profile?.isAdmin]);

  // Derived collections
  const adminCount = useMemo(
    () => profiles.filter((p) => p.is_admin).length,
    [profiles]
  );

  const trashItems = useMemo(
    () =>
      history.filter(
        (h) => h.action === 'deleted' && (showRestored || !h.restored_at)
      ),
    [history, showRestored]
  );

  const activeTrashCount = useMemo(
    () => history.filter((h) => h.action === 'deleted' && !h.restored_at).length,
    [history]
  );

  const editItems = useMemo(
    () =>
      history.filter(
        (h) => h.action === 'edited' && (showRestored || !h.restored_at)
      ),
    [history, showRestored]
  );

  const activeEditCount = useMemo(
    () => history.filter((h) => h.action === 'edited' && !h.restored_at).length,
    [history]
  );

  const qotmHonors = useMemo(() => {
    return honors
      .filter((h) => h['QOTM?'])
      .sort((a, b) => {
        if ((b.year ?? 0) !== (a.year ?? 0)) return (b.year ?? 0) - (a.year ?? 0);
        const mA = MONTHS.findIndex(
          (m) => m.toLowerCase() === (a.month ?? '').toLowerCase()
        );
        const mB = MONTHS.findIndex(
          (m) => m.toLowerCase() === (b.month ?? '').toLowerCase()
        );
        return mA - mB;
      });
  }, [honors]);

  const contenderHonors = useMemo(
    () => honors.filter((h) => h['contender?'] && !h['QOTM?']),
    [honors]
  );

  // Actions
  async function handleToggleAdmin(target: ProfileRecord) {
    setErrorMsg('');
    setBanner('');

    if (target.is_admin && adminCount <= 1) {
      setErrorMsg('Cannot remove admin from the last remaining administrator.');
      return;
    }

    setBusyId(target.id);
    const nextAdmin = !target.is_admin;
    const { error } = await supabase
      .from('profiles')
      .update({ is_admin: nextAdmin })
      .eq('id', target.id);

    setBusyId(null);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setProfiles((prev) =>
      prev.map((p) => (p.id === target.id ? { ...p, is_admin: nextAdmin } : p))
    );
    setBanner(
      `${target.display_name || target.email} is ${
        nextAdmin ? 'now an Administrator' : 'no longer an Administrator'
      }.`
    );

    if (target.id === user?.id) {
      await refreshUser();
    }
  }

  async function handleAdminLinkMember(
    target: ProfileRecord,
    newQuotedName: string
  ) {
    setErrorMsg('');
    setBanner('');
    setBusyId(`link-${target.id}`);

    const valueToSave = newQuotedName === UNLINKED ? null : newQuotedName;
    const { error } = await supabase
      .from('profiles')
      .update({ quoted_name: valueToSave })
      .eq('id', target.id);

    setBusyId(null);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setProfiles((prev) =>
      prev.map((p) =>
        p.id === target.id ? { ...p, quoted_name: valueToSave } : p
      )
    );
    setBanner(
      `Updated linked member for ${target.display_name || target.email}.`
    );

    if (target.id === user?.id) {
      await refreshUser();
    }
  }

  async function handleRestoreDeleted(item: HistoryRecord) {
    setErrorMsg('');
    setBanner('');
    setBusyId(item.id);

    const { error: insertError } = await supabase.from('quotes').insert({
      id: item.quote_id,
      quoted_person: item.quoted_person,
      quote: item.quote,
      type: item.type,
      month: item.month,
      year: item.year,
      'contender?': Boolean(item['contender?']),
      'QOTM?': Boolean(item['QOTM?']),
      created_at: item.original_created_at ?? item.created_at,
    });

    if (insertError) {
      setBusyId(null);
      setErrorMsg(
        insertError.message.includes('duplicate')
          ? 'This quote already exists in the archive.'
          : insertError.message
      );
      return;
    }

    const restoredAt = new Date().toISOString();
    await supabase
      .from('quote_history')
      .update({ restored_at: restoredAt })
      .eq('id', item.id);

    setBusyId(null);
    setBanner('Quote restored to the archive!');
    await loadAdminData(true);
  }

  async function handleRevertEdit(item: HistoryRecord) {
    setErrorMsg('');
    setBanner('');
    setBusyId(item.id);

    const { data, error: updateError } = await supabase
      .from('quotes')
      .update({
        quoted_person: item.quoted_person,
        quote: item.quote,
        type: item.type,
        month: item.month,
        year: item.year,
        'contender?': Boolean(item['contender?']),
        'QOTM?': Boolean(item['QOTM?']),
      })
      .eq('id', item.quote_id)
      .select('id')
      .maybeSingle();

    if (updateError) {
      setBusyId(null);
      setErrorMsg(updateError.message);
      return;
    }

    if (!data) {
      setBusyId(null);
      setErrorMsg(
        'That quote is no longer in the archive (it may have been deleted — check Trash to restore it first).'
      );
      return;
    }

    const restoredAt = new Date().toISOString();
    await supabase
      .from('quote_history')
      .update({ restored_at: restoredAt })
      .eq('id', item.id);

    setBusyId(null);
    setBanner('Reverted quote back to its previous version!');
    await loadAdminData(true);
  }

  async function handlePurgeHistoryItem(item: HistoryRecord) {
    setErrorMsg('');
    setBanner('');
    setBusyId(`purge-${item.id}`);

    const { error } = await supabase
      .from('quote_history')
      .delete()
      .eq('id', item.id);

    setBusyId(null);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setHistory((prev) => prev.filter((h) => h.id !== item.id));
    setBanner('Entry permanently removed.');
  }

  async function handleEmptyTrash() {
    setEmptyingTrash(true);
    setErrorMsg('');

    const { error } = await supabase
      .from('quote_history')
      .delete()
      .eq('action', 'deleted')
      .is('restored_at', null);

    setEmptyingTrash(false);
    setConfirmEmptyTrash(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setHistory((prev) =>
      prev.filter((h) => !(h.action === 'deleted' && !h.restored_at))
    );
    setBanner('Trash emptied permanently.');
  }

  async function handleToggleHonor(
    quote: HonorQuoteRecord,
    field: 'QOTM?' | 'contender?',
    nextValue: boolean
  ) {
    setErrorMsg('');
    setBanner('');
    setBusyId(`${field}-${quote.id}`);

    const { error } = await supabase
      .from('quotes')
      .update({ [field]: nextValue })
      .eq('id', quote.id);

    setBusyId(null);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setBanner(
      field === 'QOTM?'
        ? nextValue
          ? 'Quote crowned as QOTM!'
          : 'Removed QOTM crown.'
        : nextValue
          ? 'Marked as QOTM Contender.'
          : 'Removed Contender status.'
    );
    await loadAdminData(true);
  }

  if (authLoading || !user) {
    return (
      <div className="min-h-screen w-full bg-[#010612] flex items-center justify-center p-4">
        <div className="flex items-center gap-3 px-5 py-3.5 rounded-2xl bg-[#181A39] border border-white/[0.08] text-slate-200 text-sm font-medium shadow-xl">
          <Loader2 size={18} className="animate-spin text-blue-400" />
          <span>Checking permissions...</span>
        </div>
      </div>
    );
  }

  // Non-admin Access Denied Gate
  if (!profile?.isAdmin) {
    return (
      <AppShell>
        <div className="h-full flex items-center justify-center p-6">
          <div className="w-full max-w-md text-center bg-[#121530]/95 border border-red-500/25 rounded-2xl p-8 shadow-[0_18px_50px_rgba(0,0,0,0.45)]">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-red-500/15 border border-red-500/35 flex items-center justify-center text-red-400 mb-4">
              <ShieldOff size={28} />
            </div>
            <h1 className="text-xl font-bold text-white">
              Admin Access Required
            </h1>
            <p className="text-sm text-slate-400 mt-2 leading-relaxed">
              This control panel is restricted to administrators. Contact an admin if you need access.
            </p>
            <Link
              href="/dashboard"
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-400/40 text-blue-200 text-sm font-medium transition-colors"
            >
              <ArrowLeft size={15} />
              <span>Back to Dashboard</span>
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="animate-page-enter max-w-6xl mx-auto px-5 sm:px-8 py-7 sm:py-9 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-yellow-400/15 border border-yellow-400/35 text-yellow-200 text-xs font-semibold mb-3">
              <Shield size={13} className="text-yellow-400" />
              <span>Administration / Control Center</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Admin Dashboard
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Manage administrators, recover deleted or edited quotes within 30 days, and oversee QOTM honors.
            </p>
          </div>

          <button
            type="button"
            onClick={() => loadAdminData(true)}
            disabled={refreshing || dataLoading}
            className="inline-flex items-center gap-2 self-start sm:self-auto px-4 py-2 rounded-xl bg-[#121530] hover:bg-[#1E2147] border border-white/[0.08] text-slate-200 text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              size={15}
              className={refreshing ? 'animate-spin text-yellow-400' : ''}
            />
            <span>Refresh</span>
          </button>
        </div>

        {/* Alerts */}
        {banner && (
          <div className="animate-toast-in flex items-center gap-2.5 px-4 py-3 rounded-xl bg-green-500/15 border border-green-500/35 text-green-300 text-sm font-medium">
            <CheckCircle2 size={17} className="shrink-0 text-green-400" />
            <span>{banner}</span>
          </div>
        )}

        {errorMsg && (
          <div className="animate-toast-in flex items-center gap-2.5 px-4 py-3 rounded-xl bg-red-500/15 border border-red-500/35 text-red-200 text-sm font-medium">
            <AlertCircle size={17} className="shrink-0 text-red-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Top Summary KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <AdminStatCard
            icon={<Users size={18} className="text-blue-400" />}
            iconBg="bg-blue-500/15 border-blue-400/30"
            label="Accounts"
            value={dataLoading ? '...' : String(profiles.length)}
            subtext={dataLoading ? '...' : `${adminCount} ${adminCount === 1 ? 'admin' : 'admins'}`}
          />
          <AdminStatCard
            icon={<Trash2 size={18} className="text-red-400" />}
            iconBg="bg-red-500/15 border-red-500/30"
            label="Trash (30 Days)"
            value={dataLoading ? '...' : String(activeTrashCount)}
            subtext="Recoverable deletions"
          />
          <AdminStatCard
            icon={<History size={18} className="text-cyan-300" />}
            iconBg="bg-cyan-400/15 border-cyan-400/30"
            label="Edit History"
            value={dataLoading ? '...' : String(activeEditCount)}
            subtext="Revertible changes"
          />
          <AdminStatCard
            icon={<Crown size={18} className="text-yellow-400" />}
            iconBg="bg-yellow-400/15 border-yellow-400/35"
            label="QOTMs Crowned"
            value={dataLoading ? '...' : String(qotmHonors.length)}
            subtext={`${contenderHonors.length} contenders`}
          />
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="inline-flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#121530] border border-white/[0.08] flex-wrap">
            <TabButton
              active={activeTab === 'users'}
              onClick={() => setActiveTab('users')}
              icon={<Users size={15} />}
              label="Users & Admins"
              badge={profiles.length}
            />
            <TabButton
              active={activeTab === 'trash'}
              onClick={() => setActiveTab('trash')}
              icon={<Trash2 size={15} />}
              label="Trash"
              badge={activeTrashCount}
            />
            <TabButton
              active={activeTab === 'edits'}
              onClick={() => setActiveTab('edits')}
              icon={<History size={15} />}
              label="Edit History"
              badge={activeEditCount}
            />
            <TabButton
              active={activeTab === 'honors'}
              onClick={() => setActiveTab('honors')}
              icon={<Crown size={15} />}
              label="QOTM & Contenders"
              badge={qotmHonors.length}
            />
          </div>

          {(activeTab === 'trash' || activeTab === 'edits') && (
            <div className="flex items-center gap-2.5">
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showRestored}
                  onChange={(e) => setShowRestored(e.target.checked)}
                  className="rounded border-slate-600 bg-[#202531] accent-blue-500"
                />
                <span>Show already restored</span>
              </label>

              {activeTab === 'trash' && activeTrashCount > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmEmptyTrash(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-500/12 hover:bg-red-500/22 border border-red-500/35 text-red-200 text-xs font-medium transition-colors cursor-pointer"
                >
                  <Trash2 size={13} />
                  <span>Empty Trash</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Tab Content Container */}
        <section
          key={activeTab}
          className="animate-page-enter bg-[#121530]/90 border border-white/[0.08] rounded-2xl p-5 sm:p-6 shadow-[0_14px_40px_rgba(0,0,0,0.35)]"
        >
          {dataLoading ? (
            <div className="py-14 flex flex-col items-center justify-center gap-3 text-slate-400">
              <Loader2 size={24} className="animate-spin text-yellow-400" />
              <span className="text-sm">Loading admin data...</span>
            </div>
          ) : activeTab === 'users' ? (
            /* ================= USERS & ADMINS TAB ================= */
            <div className="space-y-3">
              <div className="pb-3 border-b border-white/[0.07]">
                <h2 className="text-base font-bold text-white">
                  User Accounts &amp; Admin Permissions
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Grant or revoke administrator access and verify each user&apos;s linked Group member name.
                </p>
              </div>

              {profiles.map((p) => {
                const isSelf = p.id === user.id;
                const initials = (p.display_name || p.email || '?')
                  .trim()
                  .split(/\s+/)
                  .map((w) => w[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();
                const disableDemote = p.is_admin && adminCount <= 1;

                return (
                  <div
                    key={p.id}
                    className={`rounded-xl border p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                      p.is_admin
                        ? 'bg-gradient-to-r from-yellow-400/[0.07] via-[#181A39]/90 to-[#181A39]/90 border-yellow-400/35'
                        : 'bg-[#181A39]/80 border-white/[0.07]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center text-xs font-bold shrink-0 ${
                          p.is_admin
                            ? 'bg-yellow-400/20 border-yellow-400/45 text-yellow-200'
                            : 'bg-blue-500/18 border-blue-400/35 text-blue-200'
                        }`}
                      >
                        {initials}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-white truncate">
                            {p.display_name || 'Unnamed User'}
                          </span>
                          {isSelf && (
                            <span className="px-1.5 py-0.5 rounded bg-blue-500/25 text-blue-200 text-[10px] font-bold uppercase">
                              You
                            </span>
                          )}
                          {p.is_admin ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-yellow-400 text-[#0B0E1F] text-[10px] font-bold uppercase">
                              <ShieldCheck size={11} />
                              <span>Admin</span>
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-slate-300 text-[10px] font-semibold uppercase">
                              Member
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 truncate mt-0.5">
                          {p.username ? `@${p.username} · ` : ''}
                          {p.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                      <div className="w-full sm:w-44">
                        <SelectDropdown
                          options={[UNLINKED, ...ACCOUNT_MEMBERS]}
                          value={p.quoted_name || UNLINKED}
                          onChange={(val) => handleAdminLinkMember(p, val)}
                          placeholder="Linked member"
                          accent={p.quoted_name ? 'blue' : 'neutral'}
                          size="sm"
                          icon={<User size={13} />}
                        />
                      </div>

                      <button
                        type="button"
                        disabled={busyId === p.id || disableDemote}
                        onClick={() => handleToggleAdmin(p)}
                        title={
                          disableDemote
                            ? 'At least one admin must remain'
                            : p.is_admin
                              ? 'Revoke admin permissions'
                              : 'Grant admin permissions'
                        }
                        className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer disabled:opacity-40 disabled:pointer-events-none shrink-0 ${
                          p.is_admin
                            ? 'bg-red-500/12 hover:bg-red-500/22 border-red-500/35 text-red-200'
                            : 'bg-yellow-400/15 hover:bg-yellow-400/25 border-yellow-400/40 text-yellow-200'
                        }`}
                      >
                        {busyId === p.id ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : p.is_admin ? (
                          <>
                            <ShieldOff size={14} />
                            <span>Remove Admin</span>
                          </>
                        ) : (
                          <>
                            <ShieldCheck size={14} />
                            <span>Make Admin</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : activeTab === 'trash' ? (
            /* ================= TRASH TAB (30 DAYS) ================= */
            <div className="space-y-3">
              <div className="pb-3 border-b border-white/[0.07]">
                <h2 className="text-base font-bold text-white">
                  Deleted Quotes Trash
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Deleted quotes are automatically retained for 30 days before permanent removal.
                </p>
              </div>

              {trashItems.length === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  <Trash2 size={28} className="mx-auto mb-2.5 text-slate-500" />
                  <p className="text-sm font-medium text-slate-300">
                    Trash is empty
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Any quotes deleted by users will appear here for 30 days so you can restore them.
                  </p>
                </div>
              ) : (
                trashItems.map((item) => {
                  const formatted = formatQuoteSnippet(
                    item.quote,
                    item.quoted_person
                  );
                  const daysLeft = getDaysRemaining(item.expires_at);
                  const isRestored = Boolean(item.restored_at);

                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-4 space-y-3 ${
                        isRestored
                          ? 'bg-[#181A39]/40 border-green-500/25 opacity-75'
                          : 'bg-[#181A39]/90 border-white/[0.08]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-full bg-red-500/15 border border-red-500/30 text-red-200 font-semibold">
                            Deleted by {item.changed_by_name || 'Unknown'}
                          </span>
                          <span className="text-slate-400">
                            {formatDateTime(item.created_at)}
                          </span>
                          {item['QOTM?'] && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-yellow-400 text-[#0B0E1F] text-[10px] font-bold">
                              <Crown size={10} /> QOTM
                            </span>
                          )}
                          {item['contender?'] && !item['QOTM?'] && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-200 text-[10px] font-semibold">
                              <Award size={10} /> Contender
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {isRestored ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-green-500/15 border border-green-500/35 text-green-300 font-semibold">
                              <CheckCircle2 size={11} />
                              <span>Restored</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#202531] border border-[#3A4358] text-slate-300">
                              <Clock size={11} className="text-yellow-400" />
                              <span>
                                {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left
                              </span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Quote Preview */}
                      <div className="rounded-lg bg-[#0D1027]/90 border border-white/[0.06] p-3">
                        {formatted.isMulti ? (
                          <div className="border-l-2 border-blue-400/40 pl-3 space-y-1">
                            {formatted.lines.map((l, idx) => (
                              <p key={idx} className="text-sm text-slate-100">
                                <span className="font-semibold text-blue-300">
                                  {l.person}:
                                </span>{' '}
                                &ldquo;{l.text}&rdquo;
                              </p>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-slate-100">
                            &ldquo;{formatted.lines[0]?.text ?? ''}&rdquo;{' '}
                            <span className="text-blue-300 font-semibold">
                              — {formatted.lines[0]?.person || 'Unknown'}
                            </span>
                          </p>
                        )}
                        <p className="text-[11px] text-slate-400 mt-1.5">
                          {[item.month, item.year, item.type]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={busyId === `purge-${item.id}`}
                          onClick={() => handlePurgeHistoryItem(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-red-500/18 border border-white/[0.08] hover:border-red-500/35 text-slate-300 hover:text-red-200 text-xs font-medium transition-colors cursor-pointer"
                        >
                          <Trash2 size={13} />
                          <span>Delete Forever</span>
                        </button>

                        {!isRestored && (
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => handleRestoreDeleted(item)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-green-500 hover:bg-green-400 text-[#04140B] text-xs font-semibold shadow-[0_4px_14px_rgba(34,197,94,0.25)] transition-all cursor-pointer disabled:opacity-60"
                          >
                            {busyId === item.id ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <RotateCcw size={13} />
                            )}
                            <span>Restore Quote</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : activeTab === 'edits' ? (
            /* ================= EDIT HISTORY TAB (30 DAYS) ================= */
            <div className="space-y-3">
              <div className="pb-3 border-b border-white/[0.07]">
                <h2 className="text-base font-bold text-white">
                  Quote Edit History
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Every quote edit is logged for 30 days. Revert any unwanted change back to its previous version in one click.
                </p>
              </div>

              {editItems.length === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  <History size={28} className="mx-auto mb-2.5 text-slate-500" />
                  <p className="text-sm font-medium text-slate-300">
                    No recent edits recorded
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    When anyone edits a quote, the before-and-after snapshot will appear here for 30 days.
                  </p>
                </div>
              ) : (
                editItems.map((item) => {
                  const beforeFmt = formatQuoteSnippet(
                    item.quote,
                    item.quoted_person
                  );
                  const afterFmt = formatQuoteSnippet(
                    item.new_quote,
                    item.new_quoted_person
                  );
                  const daysLeft = getDaysRemaining(item.expires_at);
                  const isRestored = Boolean(item.restored_at);

                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-4 space-y-3 ${
                        isRestored
                          ? 'bg-[#181A39]/40 border-green-500/25 opacity-75'
                          : 'bg-[#181A39]/90 border-white/[0.08]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-full bg-blue-500/18 border border-blue-400/35 text-blue-200 font-semibold">
                            Edited by {item.changed_by_name || 'Unknown'}
                          </span>
                          <span className="text-slate-400">
                            {formatDateTime(item.created_at)}
                          </span>
                          <Link
                            href={`/viewquote?quote=${encodeURIComponent(
                              item.quote_id
                            )}`}
                            className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 hover:underline"
                          >
                            <span>View current</span>
                            <ExternalLink size={11} />
                          </Link>
                        </div>

                        <div className="flex items-center gap-2">
                          {isRestored ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-green-500/15 border border-green-500/35 text-green-300 font-semibold">
                              <CheckCircle2 size={11} />
                              <span>Reverted</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#202531] border border-[#3A4358] text-slate-300">
                              <Clock size={11} className="text-yellow-400" />
                              <span>
                                {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left
                              </span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Before -> After Diff */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        <div className="rounded-lg bg-red-500/[0.06] border border-red-500/20 p-3">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-red-300 mb-1.5">
                            Before
                          </span>
                          <div className="space-y-1 text-xs sm:text-sm text-slate-200">
                            {beforeFmt.lines.map((l, idx) => (
                              <p key={idx}>
                                &ldquo;{l.text}&rdquo;{' '}
                                <span className="text-blue-300 font-semibold">
                                  — {l.person}
                                </span>
                              </p>
                            ))}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-2">
                            {[
                              item.month,
                              item.year,
                              item.type,
                              item['QOTM?'] ? 'QOTM' : null,
                              item['contender?'] ? 'Contender' : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </div>

                        <div className="rounded-lg bg-green-500/[0.06] border border-green-500/20 p-3">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-green-300 mb-1.5">
                            After
                          </span>
                          <div className="space-y-1 text-xs sm:text-sm text-slate-200">
                            {afterFmt.lines.map((l, idx) => (
                              <p key={idx}>
                                &ldquo;{l.text}&rdquo;{' '}
                                <span className="text-blue-300 font-semibold">
                                  — {l.person}
                                </span>
                              </p>
                            ))}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-2">
                            {[
                              item.new_month,
                              item.new_year,
                              item.new_type,
                              item.new_qotm ? 'QOTM' : null,
                              item.new_contender ? 'Contender' : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={busyId === `purge-${item.id}`}
                          onClick={() => handlePurgeHistoryItem(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-red-500/18 border border-white/[0.08] hover:border-red-500/35 text-slate-300 hover:text-red-200 text-xs font-medium transition-colors cursor-pointer"
                        >
                          <Trash2 size={13} />
                          <span>Dismiss</span>
                        </button>

                        {!isRestored && (
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => handleRevertEdit(item)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 border border-blue-400/45 text-blue-100 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                          >
                            {busyId === item.id ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <RotateCcw size={13} />
                            )}
                            <span>Revert to Previous</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            /* ================= QOTM & CONTENDERS TAB ================= */
            <div className="space-y-6">
              <div>
                <div className="pb-3 mb-3 border-b border-white/[0.07]">
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Crown size={16} className="text-yellow-400" />
                    <span>Crowned Quotes of the Month ({qotmHonors.length})</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    To crown a new QOTM, open any quote in View Quotes and click Edit (only admins see the QOTM toggle).
                  </p>
                </div>

                {qotmHonors.length === 0 ? (
                  <p className="text-sm text-slate-400 py-4">
                    No QOTMs crowned yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {qotmHonors.map((q) => {
                      const fmt = formatQuoteSnippet(q.quote, q.quoted_person);
                      return (
                        <div
                          key={q.id}
                          className="rounded-xl bg-[#181A39]/90 border border-yellow-400/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <span className="px-2 py-0.5 rounded-full bg-yellow-400 text-[#0B0E1F] text-[10px] font-bold uppercase">
                                {q.month} {q.year}
                              </span>
                              <span className="text-xs font-semibold text-blue-300">
                                — {fmt.lines.map((l) => l.person).join(' & ')}
                              </span>
                            </div>
                            <p className="text-sm text-white truncate">
                              &ldquo;{fmt.lines.map((l) => l.text).join(' / ')}&rdquo;
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <Link
                              href={`/viewquote?quote=${encodeURIComponent(q.id)}`}
                              className="px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs text-slate-200 font-medium transition-colors"
                            >
                              Open
                            </Link>
                            <button
                              type="button"
                              disabled={busyId === `QOTM?-${q.id}`}
                              onClick={() => handleToggleHonor(q, 'QOTM?', false)}
                              className="px-3 py-1.5 rounded-lg bg-red-500/12 hover:bg-red-500/22 border border-red-500/35 text-xs text-red-200 font-medium transition-colors cursor-pointer disabled:opacity-50"
                            >
                              Remove QOTM
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <div className="pb-3 mb-3 border-b border-white/[0.07]">
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Award size={16} className="text-amber-300" />
                    <span>QOTM Contenders ({contenderHonors.length})</span>
                  </h2>
                </div>

                {contenderHonors.length === 0 ? (
                  <p className="text-sm text-slate-400 py-4">
                    No active contenders.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {contenderHonors.map((q) => {
                      const fmt = formatQuoteSnippet(q.quote, q.quoted_person);
                      return (
                        <div
                          key={q.id}
                          className="rounded-xl bg-[#181A39]/80 border border-white/[0.07] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <span className="px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-200 text-[10px] font-semibold">
                                {q.month} {q.year}
                              </span>
                              <span className="text-xs font-semibold text-blue-300">
                                — {fmt.lines.map((l) => l.person).join(' & ')}
                              </span>
                            </div>
                            <p className="text-sm text-slate-100 truncate">
                              &ldquo;{fmt.lines.map((l) => l.text).join(' / ')}&rdquo;
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={busyId === `QOTM?-${q.id}`}
                              onClick={() => handleToggleHonor(q, 'QOTM?', true)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-[#0B0E1F] text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Crown size={12} />
                              <span>Crown QOTM</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyId === `contender?-${q.id}`}
                              onClick={() =>
                                handleToggleHonor(q, 'contender?', false)
                              }
                              className="px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-red-500/18 border border-white/[0.08] text-xs text-slate-300 hover:text-red-200 font-medium transition-colors cursor-pointer disabled:opacity-50"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Empty Trash Confirmation Modal */}
      {confirmEmptyTrash && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="animate-backdrop-in fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => {
              if (!emptyingTrash) setConfirmEmptyTrash(false);
            }}
          />
          <div className="animate-modal-in relative z-10 w-full max-w-md bg-[#181A39] border border-red-500/30 rounded-2xl p-6 shadow-2xl">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-red-500/15 border border-red-500/35 flex items-center justify-center text-red-400 shrink-0">
                <AlertTriangle size={22} />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">Empty Trash?</h2>
                <p className="text-sm text-slate-400 mt-1 leading-relaxed">
                  This will permanently remove all {activeTrashCount} deleted{' '}
                  {activeTrashCount === 1 ? 'quote' : 'quotes'} from the Trash. They will no longer be recoverable.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={emptyingTrash}
                onClick={() => setConfirmEmptyTrash(false)}
                className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-slate-200 text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={emptyingTrash}
                onClick={handleEmptyTrash}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {emptyingTrash ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>Emptying...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={15} />
                    <span>Empty Trash</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function AdminStatCard({
  icon,
  iconBg,
  label,
  value,
  subtext,
}: {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: string;
  subtext: string;
}) {
  return (
    <div className="bg-[#121530]/90 border border-white/[0.08] rounded-2xl p-4 sm:p-5 shadow-[0_10px_28px_rgba(0,0,0,0.28)]">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="text-xs font-semibold text-slate-400">{label}</span>
        <div
          className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${iconBg}`}
        >
          {icon}
        </div>
      </div>
      <div className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
        {value}
      </div>
      <p className="text-[11px] sm:text-xs text-slate-400 mt-1">{subtext}</p>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label,
  badge,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  badge: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
        active
          ? 'bg-blue-500/20 text-white border border-blue-400/35 shadow-sm'
          : 'text-slate-400 hover:text-white hover:bg-white/[0.05] border border-transparent'
      }`}
    >
      {icon}
      <span>{label}</span>
      <span
        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
          active
            ? 'bg-blue-400/25 text-blue-200'
            : 'bg-white/[0.07] text-slate-300'
        }`}
      >
        {badge}
      </span>
    </button>
  );
}
