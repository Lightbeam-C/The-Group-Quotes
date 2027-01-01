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
  Calendar,
  ChevronRight,
  Quote,
} from 'lucide-react';
import AppShell from '@/app/components/AppShell';
import SelectDropdown from '@/app/components/SelectDropdown';
import { useUser } from '@/app/components/UserContext';
import { supabase } from '@/app/lib/supabase';
import { MONTHS, YEARS, formatSpeakerName } from '@/app/lib/constants';
import { replaceDoubleQuotesWithApostrophes } from '@/app/lib/quoteFormatting';

interface QotmRow {
  id: string;
  quoted_person: string | null;
  quote: string | null;
  month: string | null;
  year: number | string | null;
  type: string | null;
}

interface ParsedQotm {
  id: string;
  lines: { text: string; person: string }[];
  speakers: string[];
  month: string;
  year: number;
  type: string;
}

function parseQotmRow(row: QotmRow): ParsedQotm {
  const texts = (row.quote ?? '')
    .split('|')
    .map((t) => replaceDoubleQuotesWithApostrophes(t.trim()));
  const people = (row.quoted_person ?? '').split('|').map((p) => p.trim());
  const count = Math.max(texts.length, people.length);
  const lines = Array.from({ length: count }, (_, idx) => ({
    text: texts[idx] ?? '',
    person: formatSpeakerName(people[idx]),
  })).filter((line) => line.text !== '');

  return {
    id: String(row.id),
    lines,
    speakers: Array.from(new Set(lines.map((l) => l.person))),
    month: (row.month ?? '').trim(),
    year: Number(row.year) || 0,
    type: (row.type ?? '').trim(),
  };
}

export default function HomePage() {
  const router = useRouter();
  const { user, profile, loading } = useUser();

  const [qotms, setQotms] = useState<ParsedQotm[]>([]);
  const [qotmLoading, setQotmLoading] = useState(true);
  const [selectedYear, setSelectedYear] = useState<string>(
    String(new Date().getFullYear())
  );

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    async function loadQotms() {
      const { data, error } = await supabase
        .from('quotes')
        .select('id, quoted_person, quote, month, year, type')
        .eq('QOTM?', true);

      if (cancelled) return;

      if (!error && data) {
        const parsed = (data as QotmRow[]).map(parseQotmRow);
        setQotms(parsed);

        // If the current year has no QOTMs yet, default to the latest year that does
        const currentYr = new Date().getFullYear();
        const yearsWithQotm = Array.from(
          new Set(parsed.map((q) => q.year).filter((y) => y > 0))
        ).sort((a, b) => b - a);

        if (
          yearsWithQotm.length > 0 &&
          !yearsWithQotm.includes(currentYr)
        ) {
          setSelectedYear(String(yearsWithQotm[0]));
        }
      }
      setQotmLoading(false);
    }

    loadQotms();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const yearOptions = useMemo(() => {
    const set = new Set<number>([...YEARS, new Date().getFullYear()]);
    qotms.forEach((q) => {
      if (q.year > 0) set.add(q.year);
    });
    return Array.from(set)
      .sort((a, b) => b - a)
      .map(String);
  }, [qotms]);

  const qotmByMonth = useMemo(() => {
    const map = new Map<string, ParsedQotm>();
    for (const q of qotms) {
      if (String(q.year) === selectedYear && q.month) {
        map.set(q.month.toLowerCase(), q);
      }
    }
    return map;
  }, [qotms, selectedYear]);

  const crownedCount = qotmByMonth.size;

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

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-7 sm:py-9 space-y-7">
        {/* Page Header + Quick Actions */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/12 border border-blue-400/25 text-blue-300 text-xs font-medium mb-3">
              <House size={13} />
              <span>Overview / Home</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {profile?.displayName
                ? `Welcome back, ${profile.displayName}`
                : 'Welcome to The Group Quotes'}
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Your shared archive for memorable moments, out-of-context lines, and monthly QOTM winners.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <Link
              href="/addquote"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-green-500 hover:bg-green-400 text-[#04140B] text-sm font-semibold shadow-[0_6px_22px_rgba(34,197,94,0.26)] transition-all"
            >
              <Plus size={16} />
              <span>Add a Quote</span>
            </Link>
            <Link
              href="/viewquotes"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#121530] hover:bg-[#1E2147] border border-white/[0.08] hover:border-blue-400/40 text-slate-200 hover:text-white text-sm font-medium transition-all"
            >
              <TextAlignStart size={16} className="text-blue-400" />
              <span>Browse Archive</span>
              <ArrowRight size={14} className="opacity-70" />
            </Link>
          </div>
        </div>

        {/* Quotes of the Month Hall of Fame */}
        <section
          aria-label="Quotes of the Month"
          className="bg-[#121530]/90 border border-white/[0.08] rounded-2xl p-5 sm:p-6 shadow-[0_14px_40px_rgba(0,0,0,0.35)]"
        >
          {/* Section Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-5 border-b border-white/[0.07]">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-yellow-400/15 border border-yellow-400/35 flex items-center justify-center shrink-0">
                <Crown size={22} className="text-yellow-400" />
              </div>
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                    Quotes of the Month
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-yellow-400/15 border border-yellow-400/35 text-yellow-200">
                    {qotmLoading ? '...' : `${crownedCount} / 12 crowned`}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                  Every monthly winning quote for {selectedYear}. Click any card to view full details.
                </p>
              </div>
            </div>

            <div className="w-full sm:w-36 shrink-0">
              <SelectDropdown
                options={yearOptions}
                value={selectedYear}
                onChange={setSelectedYear}
                placeholder="Year"
                accent="yellow"
                size="sm"
                icon={<Calendar size={14} />}
              />
            </div>
          </div>

          {/* 12-Month Grid */}
          {qotmLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
              <Loader2 size={24} className="animate-spin text-yellow-400" />
              <span className="text-sm">Loading monthly winners...</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {MONTHS.map((monthName) => {
                const winner = qotmByMonth.get(monthName.toLowerCase());

                if (!winner) {
                  return (
                    <div
                      key={monthName}
                      className="rounded-xl border border-dashed border-white/[0.08] bg-[#181A39]/35 p-4 flex flex-col justify-between min-h-[144px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          {monthName}
                        </span>
                        <span className="text-[11px] text-slate-600">
                          {selectedYear}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 italic my-4">
                        No Quote of the Month crowned yet
                      </p>
                      <div className="h-4" />
                    </div>
                  );
                }

                const isMultiLine = winner.lines.length > 1;

                return (
                  <Link
                    key={monthName}
                    href={`/viewquote?quote=${encodeURIComponent(winner.id)}`}
                    className="group relative rounded-xl bg-gradient-to-br from-yellow-400/[0.09] via-[#181A39]/95 to-[#181A39]/95 hover:from-yellow-400/[0.14] border border-yellow-400/30 hover:border-yellow-400/65 p-4 flex flex-col justify-between min-h-[144px] transition-all duration-200 shadow-[0_4px_18px_rgba(0,0,0,0.22)] hover:shadow-[0_8px_28px_rgba(0,0,0,0.35)] overflow-hidden"
                  >
                    <Quote
                      size={40}
                      className="pointer-events-none absolute right-3 bottom-2 text-yellow-400/[0.06]"
                    />

                    {/* Card Header: Month + Crown */}
                    <div className="relative flex items-center justify-between gap-2 mb-3">
                      <span className="text-xs font-bold uppercase tracking-wider text-yellow-300">
                        {monthName}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-yellow-400 text-[#0B0E1F] text-[10px] font-bold uppercase tracking-wide">
                        <Crown size={10} />
                        <span>QOTM</span>
                      </span>
                    </div>

                    {/* Winning Quote Body */}
                    <div className="relative flex-1 mb-3.5">
                      {isMultiLine ? (
                        <div className="border-l-2 border-blue-400/45 pl-2.5 space-y-1.5">
                          {winner.lines.map((line, idx) => (
                            <p
                              key={idx}
                              className="text-xs sm:text-[13px] text-slate-100 leading-snug"
                            >
                              <span className="font-semibold text-blue-300">
                                {line.person}:
                              </span>{' '}
                              &ldquo;{line.text}&rdquo;
                            </p>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm font-medium text-white leading-relaxed">
                          &ldquo;{winner.lines[0]?.text ?? ''}&rdquo;
                        </p>
                      )}
                    </div>

                    {/* Card Footer: Speaker(s) + Arrow */}
                    <div className="relative flex items-center justify-between gap-2 pt-2.5 border-t border-white/[0.07]">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-500/18 border border-blue-400/30 text-blue-200 text-[11px] font-semibold truncate">
                        — {winner.speakers.join(' & ') || 'Unknown'}
                      </span>
                      <ChevronRight
                        size={15}
                        className="text-slate-400 group-hover:text-yellow-300 group-hover:translate-x-0.5 transition-all shrink-0"
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
