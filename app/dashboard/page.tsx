'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  House,
  Plus,
  TextAlignStart,
  ArrowRight,
  Loader2,
  Crown,
  Award,
  Quote,
  Flame,
  MessageSquare,
  Ear,
  ChevronRight,
  MessagesSquare,
  Trophy,
  Calendar,
  Users,
  UserCheck,
  AlertCircle,
} from 'lucide-react';
import AppShell from '@/app/components/AppShell';
import { useUser, quoteMatchesProfile } from '@/app/components/UserContext';
import { supabase } from '@/app/lib/supabase';
import {
  MONTHS,
  CORE_PEOPLE,
  formatSpeakerName,
  getPersonFilterValue,
} from '@/app/lib/constants';
import { replaceDoubleQuotesWithApostrophes } from '@/app/lib/quoteFormatting';

interface QuoteRow {
  id: string;
  quoted_person: string | null;
  quote: string | null;
  type: string | null;
  month: string | null;
  year: number | string | null;
  created_at: string | null;
  'QOTM?'?: boolean | null;
  'contender?'?: boolean | null;
}

interface ParsedQuote {
  id: string;
  lines: { text: string; person: string }[];
  people: string[];
  type: string;
  month: string;
  monthIndex: number;
  year: number;
  createdAtMs: number;
  isQotm: boolean;
  isContender: boolean;
}

function parseQuoteRow(row: QuoteRow): ParsedQuote {
  const texts = (row.quote ?? '')
    .split('|')
    .map((t) => replaceDoubleQuotesWithApostrophes(t.trim()));
  const peopleRaw = (row.quoted_person ?? '').split('|').map((p) => p.trim());
  const count = Math.max(texts.length, peopleRaw.length);

  const lines = Array.from({ length: count }, (_, idx) => {
    const text = texts[idx] ?? '';
    const person =
      text !== '' || (peopleRaw[idx] ?? '') !== ''
        ? formatSpeakerName(peopleRaw[idx])
        : '';
    return { text, person };
  }).filter((line) => line.text !== '' || line.person !== '');

  const monthStr = (row.month ?? '').trim();
  const monthIndex = MONTHS.findIndex(
    (m) => m.toLowerCase() === monthStr.toLowerCase()
  );

  return {
    id: String(row.id),
    lines,
    people: Array.from(new Set(lines.map((l) => l.person).filter(Boolean))),
    type: (row.type ?? '').trim(),
    month: monthIndex >= 0 ? MONTHS[monthIndex] : monthStr,
    monthIndex,
    year: Number(row.year) || 0,
    createdAtMs: row.created_at ? Date.parse(row.created_at) || 0 : 0,
    isQotm: Boolean(row['QOTM?']),
    isContender: Boolean(row['contender?']),
  };
}

function getTypeBadgeStyles(type: string) {
  switch (type.toLowerCase()) {
    case 'sus':
      return 'bg-yellow-400/18 border-yellow-400/40 text-yellow-200';
    case 'non sus':
      return 'bg-blue-500/15 border-blue-400/35 text-blue-200';
    case 'misheard':
      return 'bg-cyan-400/15 border-cyan-400/35 text-cyan-200';
    default:
      return 'bg-white/[0.06] border-white/10 text-slate-300';
  }
}

export default function HomePage() {
  const router = useRouter();
  const { user, profile, loading } = useUser();

  const [allQuotes, setAllQuotes] = useState<ParsedQuote[]>([]);
  const [quotesLoading, setQuotesLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    async function loadQuotes() {
      setLoadError('');
      const { data, error } = await supabase
        .from('quotes')
        .select('id, quoted_person, quote, type, month, year, created_at, "QOTM?", "contender?"');

      if (cancelled) return;

      if (error) {
        setLoadError(error.message || 'Could not load quote statistics.');
      } else if (data) {
        setAllQuotes((data as QuoteRow[]).map(parseQuoteRow));
      }
      setQuotesLoading(false);
    }

    loadQuotes();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const linkedName = profile?.quotedName || profile?.displayName || '';
  const hasExplicitLink = Boolean(profile?.quotedName);

  // Quotes belonging to the logged-in user (sorted newest first)
  const myQuotes = useMemo(() => {
    if (!profile) return [];
    const matched = allQuotes.filter((q) =>
      quoteMatchesProfile(q.people.join('|'), profile)
    );
    return matched.sort((a, b) => {
      if (b.year !== a.year) return b.year - a.year;
      if (b.monthIndex !== a.monthIndex) return b.monthIndex - a.monthIndex;
      return b.createdAtMs - a.createdAtMs;
    });
  }, [allQuotes, profile]);

  const stats = useMemo(() => {
    const total = myQuotes.length;
    const sus = myQuotes.filter((q) => q.type.toLowerCase() === 'sus').length;
    const nonSus = myQuotes.filter(
      (q) => q.type.toLowerCase() === 'non sus'
    ).length;
    const misheard = myQuotes.filter(
      (q) => q.type.toLowerCase() === 'misheard'
    ).length;
    const qotmsWon = myQuotes.filter((q) => q.isQotm);
    const contenders = myQuotes.filter((q) => q.isContender).length;
    const multiPerson = myQuotes.filter((q) => q.lines.length > 1).length;

    const archiveShare =
      allQuotes.length > 0 ? Math.round((total / allQuotes.length) * 100) : 0;

    // Most active month
    const monthCounts = new Map<string, number>();
    for (const q of myQuotes) {
      if (q.month && q.year) {
        const label = `${q.month} ${q.year}`;
        monthCounts.set(label, (monthCounts.get(label) ?? 0) + 1);
      }
    }
    let topMonth: { label: string; count: number } | null = null;
    for (const [label, count] of monthCounts.entries()) {
      if (!topMonth || count > topMonth.count) {
        topMonth = { label, count };
      }
    }

    // Top co-star in multi-person dialogues
    const myNameLower = linkedName.trim().toLowerCase();
    const coStarCounts = new Map<string, number>();
    for (const q of myQuotes) {
      if (q.people.length > 1) {
        for (const p of q.people) {
          if (p.toLowerCase() !== myNameLower) {
            coStarCounts.set(p, (coStarCounts.get(p) ?? 0) + 1);
          }
        }
      }
    }
    let topCoStar: { name: string; count: number } | null = null;
    for (const [name, count] of coStarCounts.entries()) {
      if (!topCoStar || count > topCoStar.count) {
        topCoStar = { name, count };
      }
    }

    return {
      total,
      sus,
      nonSus,
      misheard,
      qotmsWon,
      contenders,
      multiPerson,
      archiveShare,
      topMonth,
      topCoStar,
    };
  }, [myQuotes, allQuotes.length, linkedName]);

  // Core Group Leaderboard
  const leaderboard = useMemo(() => {
    const memberSet = new Set<string>(
      CORE_PEOPLE.filter((p) => p !== 'Inspirobot' && p !== 'Everyone')
    );
    const counts = new Map<string, number>();
    for (const member of memberSet) {
      counts.set(member, 0);
    }

    for (const q of allQuotes) {
      for (const person of q.people) {
        const match = Array.from(memberSet).find(
          (m) => m.toLowerCase() === person.toLowerCase()
        );
        if (match) {
          counts.set(match, (counts.get(match) ?? 0) + 1);
        }
      }
    }

    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [allQuotes]);

  const myRank = useMemo(() => {
    if (!linkedName) return null;
    const idx = leaderboard.findIndex(
      (entry) => entry.name.toLowerCase() === linkedName.toLowerCase()
    );
    return idx >= 0 ? idx + 1 : null;
  }, [leaderboard, linkedName]);

  const recentFive = myQuotes.slice(0, 5);
  const myQuotesHref = linkedName
    ? `/viewquotes?person=${encodeURIComponent(getPersonFilterValue(linkedName))}`
    : '/viewquotes';

  if (loading || !user) {
    return (
      <div className="min-h-screen w-full bg-[#010612] flex items-center justify-center p-4">
        <div className="flex items-center gap-3 px-5 py-3.5 rounded-2xl bg-[#181A39] border border-white/[0.08] text-slate-200 text-sm font-medium shadow-xl">
          <Loader2 size={18} className="animate-spin text-blue-400" />
          <span>Loading your workspace...</span>
        </div>
      </div>
    );
  }

  const pct = (part: number) =>
    stats.total > 0 ? Math.round((part / stats.total) * 100) : 0;

  return (
    <AppShell>
      <div className="animate-page-enter max-w-6xl mx-auto px-5 sm:px-8 py-7 sm:py-9 space-y-6">
        {/* Personalized Header + Quick Access Buttons */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-3">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/12 border border-blue-400/25 text-blue-300 text-xs font-medium">
                <House size={13} />
                <span>Personal Dashboard</span>
              </span>
              {hasExplicitLink && (
                <Link
                  href="/profile"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-slate-300 text-xs transition-colors"
                >
                  <UserCheck size={12} className="text-green-400" />
                  <span>Linked to {profile?.quotedName}</span>
                </Link>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {profile?.displayName
                ? `Welcome back, ${profile.displayName}`
                : 'Welcome to The Group Quotes'}
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Here&apos;s your personal quote breakdown, recent moments, and shortcuts across the archive.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <Link
              href="/addquote"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-green-500 hover:bg-green-400 text-[#04140B] text-sm font-semibold shadow-[0_6px_22px_rgba(34,197,94,0.26)] transition-all"
            >
              <Plus size={16} />
              <span>Add Quote</span>
            </Link>
            <Link
              href="/viewquotes"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#121530] hover:bg-[#1E2147] border border-white/[0.08] hover:border-blue-400/40 text-slate-200 hover:text-white text-sm font-medium transition-all"
            >
              <TextAlignStart size={16} className="text-blue-400" />
              <span>View Quotes</span>
            </Link>
            <Link
              href={myQuotesHref}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-500/18 hover:bg-blue-500/28 border border-blue-400/35 text-blue-200 text-sm font-medium transition-all"
            >
              <Quote size={15} />
              <span>My Quotes</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        {/* Prompt to link profile if not explicitly linked yet */}
        {!hasExplicitLink && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-2xl bg-blue-500/12 border border-blue-400/30 text-sm">
            <div className="flex items-center gap-2.5 text-blue-100">
              <UserCheck size={18} className="text-blue-400 shrink-0" />
              <span>
                Link your account to your name in The Group to make sure your personal quote stats match accurately.
              </span>
            </div>
            <Link
              href="/profile"
              className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3.5 py-1.5 rounded-xl bg-blue-500/25 hover:bg-blue-500/35 border border-blue-400/40 text-blue-100 text-xs font-semibold shrink-0 transition-colors"
            >
              <span>Set Up Profile</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        )}

        {loadError && (
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-red-500/15 border border-red-500/35 text-red-200 text-sm">
            <AlertCircle size={18} className="text-red-400 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        {/* Top 4 Personal KPI Stat Cards */}
        <section
          aria-label="Your quote statistics"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3.5"
        >
          <StatCard
            icon={<Quote size={18} className="text-blue-400" />}
            iconBg="bg-blue-500/15 border-blue-400/30"
            label="Your Total Quotes"
            value={quotesLoading ? '...' : String(stats.total)}
            subtext={
              quotesLoading
                ? 'Calculating...'
                : myRank
                  ? `#${myRank} in The Group · ${stats.archiveShare}% of archive`
                  : `${stats.archiveShare}% of ${allQuotes.length} quotes`
            }
          />

          <StatCard
            icon={<Flame size={18} className="text-yellow-400" />}
            iconBg="bg-yellow-400/15 border-yellow-400/35"
            label="Sus Quotes"
            value={quotesLoading ? '...' : String(stats.sus)}
            subtext={
              quotesLoading ? '...' : `${pct(stats.sus)}% of your quotes`
            }
          />

          <StatCard
            icon={<MessageSquare size={18} className="text-blue-300" />}
            iconBg="bg-blue-500/15 border-blue-400/30"
            label="Non Sus Quotes"
            value={quotesLoading ? '...' : String(stats.nonSus)}
            subtext={
              quotesLoading ? '...' : `${pct(stats.nonSus)}% of your quotes`
            }
          />

          <StatCard
            icon={<Ear size={18} className="text-cyan-300" />}
            iconBg="bg-cyan-400/15 border-cyan-400/35"
            label="Misheard Quotes"
            value={quotesLoading ? '...' : String(stats.misheard)}
            subtext={
              quotesLoading ? '...' : `${pct(stats.misheard)}% of your quotes`
            }
          />
        </section>

        {/* Category Split Bar */}
        {!quotesLoading && stats.total > 0 && (
          <section className="bg-[#121530]/90 border border-white/[0.08] rounded-2xl p-4 sm:p-5 shadow-[0_10px_30px_rgba(0,0,0,0.3)]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Your Quote Type Breakdown
              </h2>
              <div className="flex items-center gap-4 text-xs text-slate-300 flex-wrap">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
                  <span>
                    Sus <strong className="text-white">{pct(stats.sus)}%</strong>
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-400" />
                  <span>
                    Non Sus{' '}
                    <strong className="text-white">{pct(stats.nonSus)}%</strong>
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
                  <span>
                    Misheard{' '}
                    <strong className="text-white">{pct(stats.misheard)}%</strong>
                  </span>
                </span>
              </div>
            </div>

            <div className="h-3 w-full rounded-full bg-[#202531] overflow-hidden flex gap-0.5 p-0.5 border border-white/[0.06]">
              {stats.sus > 0 && (
                <div
                  style={{ width: `${(stats.sus / stats.total) * 100}%` }}
                  title={`Sus: ${stats.sus}`}
                  className="h-full rounded-full bg-yellow-400 transition-all duration-500"
                />
              )}
              {stats.nonSus > 0 && (
                <div
                  style={{ width: `${(stats.nonSus / stats.total) * 100}%` }}
                  title={`Non Sus: ${stats.nonSus}`}
                  className="h-full rounded-full bg-blue-400 transition-all duration-500"
                />
              )}
              {stats.misheard > 0 && (
                <div
                  style={{ width: `${(stats.misheard / stats.total) * 100}%` }}
                  title={`Misheard: ${stats.misheard}`}
                  className="h-full rounded-full bg-cyan-400 transition-all duration-500"
                />
              )}
            </div>
          </section>
        )}

        {/* Main 2-Column Content: Recent 5 Quotes + Highlights & Leaderboard */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Your 5 Most Recent Quotes */}
          <section
            aria-label="Your 5 most recent quotes"
            className="lg:col-span-8 bg-[#121530]/90 border border-white/[0.08] rounded-2xl p-5 sm:p-6 shadow-[0_14px_40px_rgba(0,0,0,0.35)]"
          >
            <div className="flex items-center justify-between gap-3 pb-4 mb-4 border-b border-white/[0.07]">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base sm:text-lg font-bold text-white">
                    Your Most Recent Quotes
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-blue-500/15 border border-blue-400/30 text-blue-200 text-[11px] font-semibold">
                    Latest 5
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Click any quote to view full details, edit, or share.
                </p>
              </div>

              <Link
                href={myQuotesHref}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-400 hover:text-blue-300 shrink-0 transition-colors"
              >
                <span>View all</span>
                <ChevronRight size={14} />
              </Link>
            </div>

            {quotesLoading ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-400">
                <Loader2 size={22} className="animate-spin text-blue-400" />
                <span className="text-sm">Loading your quotes...</span>
              </div>
            ) : recentFive.length === 0 ? (
              <div className="py-10 text-center">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-blue-500/12 border border-blue-400/25 flex items-center justify-center text-blue-300 mb-3">
                  <Quote size={22} />
                </div>
                <h3 className="text-sm font-semibold text-white">
                  No quotes found for {linkedName || 'your account'} yet
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  Check your linked member name in Profile settings or add a new quote to get on the board!
                </p>
                <div className="mt-4 flex items-center justify-center gap-2.5">
                  <Link
                    href="/profile"
                    className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-xs font-medium text-slate-200 transition-colors"
                  >
                    Check Profile Link
                  </Link>
                  <Link
                    href="/addquote"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-green-500 hover:bg-green-400 text-[#04140B] text-xs font-semibold transition-colors"
                  >
                    <Plus size={14} />
                    <span>Add Quote</span>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentFive.map((quote) => {
                  const isMultiLine = quote.lines.length > 1;
                  const dateLabel = [
                    quote.month,
                    quote.year > 0 ? String(quote.year) : '',
                  ]
                    .filter(Boolean)
                    .join(' ');

                  return (
                    <Link
                      key={quote.id}
                      href={`/viewquote?quote=${encodeURIComponent(quote.id)}`}
                      className={`group block rounded-xl border px-4 py-3.5 transition-all duration-200 ease-out hover:-translate-y-[1px] active:scale-[0.995] ${
                        quote.isQotm
                          ? 'bg-gradient-to-r from-yellow-400/[0.08] via-[#181A39]/95 to-[#181A39]/95 border-yellow-400/45 hover:border-yellow-400/75'
                          : 'bg-[#181A39]/90 hover:bg-[#1E2147] border-white/[0.07] hover:border-blue-400/45'
                      }`}
                    >
                      {isMultiLine ? (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-blue-300/90">
                              <MessagesSquare size={12} />
                              <span>Dialogue · {quote.lines.length} lines</span>
                            </span>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {quote.isQotm && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-yellow-400 text-[#0B0E1F]">
                                  <Crown size={10} />
                                  <span>QOTM</span>
                                </span>
                              )}
                              {quote.isContender && !quote.isQotm && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-400/15 border border-amber-400/35 text-amber-200">
                                  <Award size={10} />
                                  <span>Contender</span>
                                </span>
                              )}
                              {dateLabel && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] bg-[#202531] border border-[#3A4358]/80 text-slate-300">
                                  {dateLabel}
                                </span>
                              )}
                              {quote.type && (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getTypeBadgeStyles(
                                    quote.type
                                  )}`}
                                >
                                  {quote.type}
                                </span>
                              )}
                              <ChevronRight
                                size={14}
                                className="text-slate-500 group-hover:text-blue-300 group-hover:translate-x-0.5 transition-all"
                              />
                            </div>
                          </div>

                          <div className="border-l-2 border-blue-400/40 pl-3 space-y-1.5">
                            {quote.lines.map((line, idx) => (
                              <div
                                key={idx}
                                className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-2"
                              >
                                <span className="inline-flex self-start px-2 py-0.5 rounded-md bg-blue-500/18 border border-blue-400/30 text-blue-200 text-[11px] font-semibold shrink-0">
                                  {line.person}
                                </span>
                                <p className="text-sm text-slate-100 leading-relaxed break-words">
                                  &ldquo;{line.text}&rdquo;
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <p className="text-sm sm:text-[15px] text-slate-100 leading-relaxed break-words flex-1">
                            &ldquo;{quote.lines[0]?.text ?? ''}&rdquo;
                          </p>
                          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                            {quote.isQotm && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-yellow-400 text-[#0B0E1F]">
                                <Crown size={10} />
                                <span>QOTM</span>
                              </span>
                            )}
                            {quote.isContender && !quote.isQotm && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-400/15 border border-amber-400/35 text-amber-200">
                                <Award size={10} />
                                <span>Contender</span>
                              </span>
                            )}
                            {dateLabel && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] bg-[#202531] border border-[#3A4358]/80 text-slate-300">
                                {dateLabel}
                              </span>
                            )}
                            {quote.type && (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getTypeBadgeStyles(
                                  quote.type
                                )}`}
                              >
                                {quote.type}
                              </span>
                            )}
                            <ChevronRight
                              size={14}
                              className="text-slate-500 group-hover:text-blue-300 group-hover:translate-x-0.5 transition-all"
                            />
                          </div>
                        </div>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right Column: Personal Highlights + Group Leaderboard */}
          <div className="lg:col-span-4 space-y-5">
            {/* Personal Highlights Card */}
            <section className="bg-[#121530]/90 border border-white/[0.08] rounded-2xl p-5 shadow-[0_10px_30px_rgba(0,0,0,0.3)]">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300 mb-3.5">
                Personal Highlights
              </h2>

              <div className="space-y-3">
                <HighlightRow
                  icon={<Crown size={15} className="text-yellow-400" />}
                  label="QOTM Wins"
                  value={
                    quotesLoading ? (
                      '...'
                    ) : stats.qotmsWon.length > 0 ? (
                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        <span className="font-bold text-yellow-300">
                          {stats.qotmsWon.length}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          ({stats.qotmsWon.map((q) => q.month.slice(0, 3)).join(', ')})
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-400">0 yet</span>
                    )
                  }
                />

                <HighlightRow
                  icon={<Award size={15} className="text-amber-300" />}
                  label="QOTM Contenders"
                  value={
                    quotesLoading ? (
                      '...'
                    ) : (
                      <span className="font-semibold text-white">
                        {stats.contenders}
                      </span>
                    )
                  }
                />

                <HighlightRow
                  icon={<Calendar size={15} className="text-blue-400" />}
                  label="Peak Month"
                  value={
                    quotesLoading ? (
                      '...'
                    ) : stats.topMonth ? (
                      <span className="text-white font-medium text-right">
                        {stats.topMonth.label}{' '}
                        <span className="text-slate-400 text-xs">
                          ({stats.topMonth.count})
                        </span>
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )
                  }
                />

                <HighlightRow
                  icon={<MessagesSquare size={15} className="text-blue-300" />}
                  label="Multi-Person Quotes"
                  value={
                    quotesLoading ? (
                      '...'
                    ) : (
                      <span className="font-semibold text-white">
                        {stats.multiPerson}
                      </span>
                    )
                  }
                />

                <HighlightRow
                  icon={<Users size={15} className="text-green-400" />}
                  label="Top Co-Star"
                  value={
                    quotesLoading ? (
                      '...'
                    ) : stats.topCoStar ? (
                      <span className="text-blue-200 font-semibold">
                        {stats.topCoStar.name}{' '}
                        <span className="text-slate-400 font-normal text-xs">
                          ({stats.topCoStar.count})
                        </span>
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )
                  }
                />
              </div>
            </section>

            {/* Group Leaderboard */}
            <section className="bg-[#121530]/90 border border-white/[0.08] rounded-2xl p-5 shadow-[0_10px_30px_rgba(0,0,0,0.3)]">
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <div className="flex items-center gap-2">
                  <Trophy size={15} className="text-yellow-400" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
                    Group Leaderboard
                  </h2>
                </div>
                <span className="text-[11px] text-slate-400">
                  {allQuotes.length} total
                </span>
              </div>

              {quotesLoading ? (
                <div className="py-6 flex justify-center">
                  <Loader2 size={18} className="animate-spin text-blue-400" />
                </div>
              ) : (
                <div className="space-y-2.5">
                  {leaderboard.map((entry, index) => {
                    const maxCount = leaderboard[0]?.count || 1;
                    const widthPct = Math.max(
                      4,
                      Math.round((entry.count / maxCount) * 100)
                    );
                    const isMe =
                      linkedName.toLowerCase() === entry.name.toLowerCase();

                    return (
                      <Link
                        key={entry.name}
                        href={`/viewquotes?person=${encodeURIComponent(entry.name)}`}
                        className={`block rounded-xl p-2.5 border transition-colors ${
                          isMe
                            ? 'bg-blue-500/15 border-blue-400/40'
                            : 'bg-[#181A39]/65 border-white/[0.05] hover:border-white/[0.14]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-5 text-center font-mono font-bold shrink-0 ${
                                index === 0
                                  ? 'text-yellow-400'
                                  : index === 1
                                    ? 'text-slate-300'
                                    : index === 2
                                      ? 'text-amber-500'
                                      : 'text-slate-500'
                              }`}
                            >
                              #{index + 1}
                            </span>
                            <span
                              className={`font-semibold truncate ${
                                isMe ? 'text-blue-200' : 'text-slate-100'
                              }`}
                            >
                              {entry.name}
                            </span>
                            {isMe && (
                              <span className="px-1.5 py-0.2 rounded bg-blue-500/30 text-blue-200 text-[10px] font-bold uppercase">
                                You
                              </span>
                            )}
                          </div>
                          <span className="font-mono font-semibold text-slate-200 shrink-0">
                            {entry.count}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#202531] overflow-hidden">
                          <div
                            style={{ width: `${widthPct}%` }}
                            className={`h-full rounded-full transition-all duration-500 ${
                              isMe
                                ? 'bg-blue-400'
                                : index === 0
                                  ? 'bg-yellow-400'
                                  : 'bg-slate-500/75'
                            }`}
                          />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function StatCard({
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
    <div className="bg-[#121530]/90 border border-white/[0.08] hover:border-white/[0.15] rounded-2xl p-4 sm:p-5 shadow-[0_10px_28px_rgba(0,0,0,0.28)] transition-all duration-200 hover:-translate-y-0.5 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 mb-3">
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
      <p className="text-[11px] sm:text-xs text-slate-400 mt-1 truncate">
        {subtext}
      </p>
    </div>
  );
}

function HighlightRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 border-b border-white/[0.06] last:border-b-0 last:pb-0">
      <div className="flex items-center gap-2 text-xs text-slate-400 shrink-0">
        {icon}
        <span>{label}</span>
      </div>
      <div className="text-xs sm:text-sm">{value}</div>
    </div>
  );
}
