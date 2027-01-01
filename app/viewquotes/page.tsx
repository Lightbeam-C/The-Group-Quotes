'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  TextAlignStart,
  Plus,
  Search,
  X,
  Calendar,
  User,
  Tag,
  ArrowUpDown,
  RotateCcw,
  RefreshCw,
  Quote,
  MessagesSquare,
  AlertCircle,
  Loader2,
  SlidersHorizontal,
  ChevronRight,
  CheckCircle2,
  Crown,
  Award,
} from 'lucide-react';
import AppShell from '@/app/components/AppShell';
import SelectDropdown from '@/app/components/SelectDropdown';
import { supabase } from '@/app/lib/supabase';
import { replaceDoubleQuotesWithApostrophes } from '@/app/lib/quoteFormatting';
import {
  PEOPLE,
  MONTHS,
  YEARS as DEFAULT_YEARS,
  TYPES,
  isCorePerson,
  isOtherPerson,
  getPersonFilterValue,
  formatSpeakerName,
} from '@/app/lib/constants';

interface QuoteRow {
  id?: number | string;
  quoted_person?: string | null;
  quote?: string | null;
  quote_text?: string | null;
  type?: string | null;
  month?: string | null;
  year?: number | string | null;
  created_at?: string | null;
  'QOTM?'?: boolean | null;
  'contender?'?: boolean | null;
}

interface ParsedQuoteLine {
  text: string;
  person: string;
}

interface NormalizedQuote {
  key: string;
  dbId: string | null;
  numericId: number;
  createdAtMs: number;
  lines: ParsedQuoteLine[];
  people: string[];
  rawText: string;
  type: string;
  month: string;
  monthIndex: number;
  year: number;
  isQotm: boolean;
  isContender: boolean;
}

const ALL_YEARS = 'All Years';
const ALL_MONTHS = 'All Months';
const ALL_PEOPLE = 'All People';
const THE_GROUP_FILTER = 'The Group';
const OTHER_FILTER = 'Other';
const ALL_TYPES = 'All Types';

const SORT_OPTIONS = [
  'Date (Newest)',
  'Date (Oldest)',
  'Person (A–Z)',
  'Type (A–Z)',
  'Month (Jan–Dec)',
] as const;

type SortOption = (typeof SORT_OPTIONS)[number];

function normalizeQuote(row: QuoteRow, fallbackIndex: number): NormalizedQuote {
  const rawQuote = row.quote ?? row.quote_text ?? '';
  const rawPeople = row.quoted_person ?? '';
  const texts = rawQuote.split('|').map((t) => t.trim());
  const peopleList = rawPeople.split('|').map((p) => p.trim());
  const count = Math.max(texts.length, peopleList.length);

  const lines: ParsedQuoteLine[] = Array.from({ length: count }, (_, idx) => {
    const text = replaceDoubleQuotesWithApostrophes(texts[idx] ?? '');
    const rawPerson = peopleList[idx] ?? '';
    return {
      text,
      person: text !== '' || rawPerson !== '' ? formatSpeakerName(rawPerson) : '',
    };
  }).filter((line) => line.text !== '' || line.person !== '');

  const uniquePeople = Array.from(
    new Set(lines.map((l) => l.person).filter(Boolean))
  );

  const monthStr = (row.month ?? '').trim();
  const monthIdx = MONTHS.findIndex(
    (m) => m.toLowerCase() === monthStr.toLowerCase()
  );
  const yearNum = Number(row.year) || 0;
  const numericId =
    typeof row.id === 'number'
      ? row.id
      : Number.isFinite(Number(row.id))
        ? Number(row.id)
        : fallbackIndex;
  const createdAtMs = row.created_at ? Date.parse(row.created_at) || 0 : 0;

  const hasDbId = row.id !== undefined && row.id !== null && String(row.id) !== '';

  return {
    key: hasDbId ? String(row.id) : `quote-${fallbackIndex}`,
    dbId: hasDbId ? String(row.id) : null,
    numericId,
    createdAtMs,
    lines,
    people: uniquePeople,
    rawText: lines.map((l) => l.text).join(' '),
    type: (row.type ?? '').trim(),
    month: monthIdx >= 0 ? MONTHS[monthIdx] : monthStr,
    monthIndex: monthIdx,
    year: yearNum,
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

export default function ViewQuotesPage() {
  const now = new Date();
  const currentYear = String(now.getFullYear());
  const currentMonth = now.toLocaleString('en-US', { month: 'long' });

  const [quotes, setQuotes] = useState<NormalizedQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [deletedBanner, setDeletedBanner] = useState(false);

  // Defaults on open: current year, current month, and Sus quotes
  const [selectedYear, setSelectedYear] = useState<string>(currentYear);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonth);
  const [selectedPerson, setSelectedPerson] = useState<string>(ALL_PEOPLE);
  const [selectedType, setSelectedType] = useState<string>('Sus');
  const [qotmOnly, setQotmOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<SortOption>('Date (Newest)');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const fetchQuotes = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorMsg('');

    const { data, error } = await supabase.from('quotes').select('*');

    if (error) {
      setErrorMsg(error.message || 'Failed to load quotes from the archive.');
    } else {
      const normalized = ((data as QuoteRow[]) || []).map((row, idx) =>
        normalizeQuote(row, idx)
      );
      setQuotes(normalized);
    }

    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadInitial() {
      const params = new URLSearchParams(window.location.search);
      const personParam = params.get('person');
      const deletedParam = params.get('deleted');

      const { data, error } = await supabase.from('quotes').select('*');
      if (cancelled) return;

      if (personParam) {
        const normalizedParam =
          personParam === ALL_PEOPLE || personParam === THE_GROUP_FILTER
            ? personParam
            : getPersonFilterValue(personParam);
        setSelectedPerson(normalizedParam);
        setSelectedYear(ALL_YEARS);
        setSelectedMonth(ALL_MONTHS);
        setSelectedType(ALL_TYPES);
      }

      if (deletedParam === '1') {
        setDeletedBanner(true);
        window.history.replaceState({}, '', '/viewquotes');
      }

      if (error) {
        setErrorMsg(error.message || 'Failed to load quotes from the archive.');
      } else {
        const normalized = ((data as QuoteRow[]) || []).map((row, idx) =>
          normalizeQuote(row, idx)
        );
        setQuotes(normalized);
      }
      setLoading(false);
    }

    loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!deletedBanner) return;
    const timer = setTimeout(() => setDeletedBanner(false), 4000);
    return () => clearTimeout(timer);
  }, [deletedBanner]);

  // Build dynamic filter lists combining defaults + any values found in DB
  const yearOptions = useMemo(() => {
    const yearSet = new Set<number>([...DEFAULT_YEARS, Number(currentYear)]);
    quotes.forEach((q) => {
      if (q.year > 0) yearSet.add(q.year);
    });
    const sortedYears = Array.from(yearSet).sort((a, b) => b - a);
    return [ALL_YEARS, ...sortedYears.map(String)];
  }, [quotes, currentYear]);

  const monthOptions = useMemo(() => [ALL_MONTHS, ...MONTHS], []);

  const personOptions = useMemo(
    () => [ALL_PEOPLE, THE_GROUP_FILTER, ...PEOPLE],
    []
  );

  const typeOptions = useMemo(() => [ALL_TYPES, ...TYPES], []);

  // Filtered and sorted quotes
  const displayedQuotes = useMemo(() => {
    const query = replaceDoubleQuotesWithApostrophes(searchQuery.trim()).toLowerCase();

    const filtered = quotes.filter((q) => {
      if (selectedYear !== ALL_YEARS && String(q.year) !== selectedYear) {
        return false;
      }
      if (
        selectedMonth !== ALL_MONTHS &&
        q.month.toLowerCase() !== selectedMonth.toLowerCase()
      ) {
        return false;
      }
      if (selectedPerson === THE_GROUP_FILTER) {
        const hasGroupMember = q.people.some((person) => isCorePerson(person));
        if (!hasGroupMember) {
          return false;
        }
      } else if (selectedPerson === OTHER_FILTER) {
        const hasOtherPerson = q.people.some((person) => isOtherPerson(person));
        if (!hasOtherPerson) {
          return false;
        }
      } else if (
        selectedPerson !== ALL_PEOPLE &&
        !q.people.some(
          (person) => person.toLowerCase() === selectedPerson.toLowerCase()
        )
      ) {
        return false;
      }
      if (
        selectedType !== ALL_TYPES &&
        q.type.toLowerCase() !== selectedType.toLowerCase()
      ) {
        return false;
      }
      if (qotmOnly && !q.isQotm) {
        return false;
      }
      if (query) {
        const haystack = [
          q.rawText,
          q.people.join(' '),
          q.type,
          q.month,
          String(q.year),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }
      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case 'Date (Newest)': {
          if (b.year !== a.year) return b.year - a.year;
          if (b.monthIndex !== a.monthIndex) return b.monthIndex - a.monthIndex;
          if (b.createdAtMs !== a.createdAtMs) return b.createdAtMs - a.createdAtMs;
          return b.numericId - a.numericId;
        }
        case 'Date (Oldest)': {
          if (a.year !== b.year) return a.year - b.year;
          if (a.monthIndex !== b.monthIndex) return a.monthIndex - b.monthIndex;
          if (a.createdAtMs !== b.createdAtMs) return a.createdAtMs - b.createdAtMs;
          return a.numericId - b.numericId;
        }
        case 'Person (A–Z)': {
          const personA = (
            a.people[0] ? getPersonFilterValue(a.people[0]) : 'zzz'
          ).toLowerCase();
          const personB = (
            b.people[0] ? getPersonFilterValue(b.people[0]) : 'zzz'
          ).toLowerCase();
          const cmp = personA.localeCompare(personB);
          return cmp !== 0 ? cmp : b.numericId - a.numericId;
        }
        case 'Type (A–Z)': {
          const typeA = (a.type || 'zzz').toLowerCase();
          const typeB = (b.type || 'zzz').toLowerCase();
          const cmp = typeA.localeCompare(typeB);
          return cmp !== 0 ? cmp : b.numericId - a.numericId;
        }
        case 'Month (Jan–Dec)': {
          const mA = a.monthIndex === -1 ? 99 : a.monthIndex;
          const mB = b.monthIndex === -1 ? 99 : b.monthIndex;
          if (mA !== mB) return mA - mB;
          return b.year - a.year;
        }
      }
    });

    return sorted;
  }, [
    quotes,
    selectedYear,
    selectedMonth,
    selectedPerson,
    selectedType,
    qotmOnly,
    sortBy,
    searchQuery,
  ]);

  // Winning QOTM for the currently selected month (shown as a spotlight banner)
  const monthQotm = useMemo(() => {
    if (selectedMonth === ALL_MONTHS || qotmOnly) return null;
    return (
      quotes.find(
        (q) =>
          q.isQotm &&
          q.month.toLowerCase() === selectedMonth.toLowerCase() &&
          (selectedYear === ALL_YEARS || String(q.year) === selectedYear)
      ) ?? null
    );
  }, [quotes, selectedMonth, selectedYear, qotmOnly]);

  const isFiltered =
    selectedYear !== ALL_YEARS ||
    selectedMonth !== ALL_MONTHS ||
    selectedPerson !== ALL_PEOPLE ||
    selectedType !== ALL_TYPES ||
    qotmOnly ||
    searchQuery.trim() !== '';

  const isDefaultView =
    selectedYear === currentYear &&
    selectedMonth === currentMonth &&
    selectedPerson === ALL_PEOPLE &&
    selectedType === 'Sus' &&
    !qotmOnly &&
    searchQuery.trim() === '';

  function showAllQuotes() {
    setSelectedYear(ALL_YEARS);
    setSelectedMonth(ALL_MONTHS);
    setSelectedPerson(ALL_PEOPLE);
    setSelectedType(ALL_TYPES);
    setQotmOnly(false);
    setSearchQuery('');
  }

  function resetToDefaultView() {
    setSelectedYear(currentYear);
    setSelectedMonth(currentMonth);
    setSelectedPerson(ALL_PEOPLE);
    setSelectedType('Sus');
    setQotmOnly(false);
    setSortBy('Date (Newest)');
    setSearchQuery('');
  }

  function toggleQotmOnly() {
    if (!qotmOnly) {
      setQotmOnly(true);
      setSelectedMonth(ALL_MONTHS);
      setSelectedType(ALL_TYPES);
      setSortBy('Month (Jan–Dec)');
    } else {
      setQotmOnly(false);
    }
  }

  return (
    <AppShell noScroll>
      <div className="h-full w-full max-w-6xl mx-auto px-4 sm:px-7 py-5 sm:py-6 flex flex-col overflow-hidden gap-4">
        {/* Compact Page Header (Fixed) */}
        <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-blue-500/12 border border-blue-400/25 text-blue-300 text-xs font-medium mb-1.5">
              <TextAlignStart size={12} />
              <span>Quotes / Archive</span>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                View Quotes
              </h1>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/15 border border-blue-400/35 text-blue-200 text-xs font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                {loading
                  ? 'Loading...'
                  : `${displayedQuotes.length} ${
                      displayedQuotes.length === 1 ? 'quote' : 'quotes'
                    } displayed`}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => fetchQuotes(true)}
              disabled={refreshing || loading}
              title="Refresh quotes"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#121530] hover:bg-[#1E2147] border border-white/[0.08] text-slate-300 hover:text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                size={15}
                className={refreshing ? 'animate-spin text-blue-400' : ''}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <Link
              href="/addquote"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-green-500 hover:bg-green-400 text-[#04140B] text-xs sm:text-sm font-semibold shadow-[0_6px_20px_rgba(34,197,94,0.25)] transition-all"
            >
              <Plus size={16} />
              <span>Add Quote</span>
            </Link>
          </div>
        </div>

        {/* Deleted confirmation toast */}
        {deletedBanner && (
          <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-green-500/15 border border-green-500/35 text-green-300 text-xs sm:text-sm font-medium">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 size={16} className="shrink-0 text-green-400" />
              <span>Quote permanently deleted from the archive.</span>
            </div>
            <button
              type="button"
              onClick={() => setDeletedBanner(false)}
              aria-label="Dismiss notification"
              className="p-1 rounded-md text-green-300/80 hover:text-green-100 hover:bg-green-500/20 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Search, Filter & Sort Toolbar (Fixed) */}
        <div className="shrink-0 bg-[#121530]/90 border border-white/[0.08] rounded-2xl p-3.5 sm:p-4 shadow-[0_8px_28px_rgba(0,0,0,0.28)] space-y-3">
          {/* Top row: Search + Quick Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search quotes, people, month, or category..."
                className="w-full h-10 pl-10 pr-9 rounded-xl bg-[#202531] border border-[#3A4358] focus:border-blue-400 focus:ring-2 focus:ring-blue-500/25 text-sm text-white placeholder:text-slate-500 focus:outline-none transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleQotmOnly}
                title="Show only Quotes of the Month"
                className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                  qotmOnly
                    ? 'bg-yellow-400 border-yellow-300 text-[#0B0E1F] shadow-[0_2px_14px_rgba(250,204,21,0.3)]'
                    : 'bg-yellow-400/10 hover:bg-yellow-400/20 border-yellow-400/30 text-yellow-200'
                }`}
              >
                <Crown size={14} />
                <span>QOTM</span>
              </button>

              {isFiltered && (
                <button
                  type="button"
                  onClick={showAllQuotes}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-slate-200 text-xs font-medium transition-colors cursor-pointer"
                >
                  <SlidersHorizontal size={13} />
                  <span>Show All</span>
                </button>
              )}

              {!isDefaultView && (
                <button
                  type="button"
                  onClick={resetToDefaultView}
                  title={`Reset to ${currentMonth} ${currentYear} • Sus`}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-slate-300 hover:text-white text-xs font-medium transition-colors cursor-pointer"
                >
                  <RotateCcw size={13} />
                  <span>Default</span>
                </button>
              )}
            </div>
          </div>

          {/* Bottom row: Category Filters + Sort Order */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            <SelectDropdown
              options={yearOptions}
              value={selectedYear}
              onChange={setSelectedYear}
              placeholder="Year"
              accent={selectedYear === ALL_YEARS ? 'neutral' : 'yellow'}
              size="sm"
              icon={<Calendar size={14} />}
            />

            <SelectDropdown
              options={monthOptions}
              value={selectedMonth}
              onChange={setSelectedMonth}
              placeholder="Month"
              accent={selectedMonth === ALL_MONTHS ? 'neutral' : 'yellow'}
              size="sm"
              icon={<Calendar size={14} />}
            />

            <SelectDropdown
              options={personOptions}
              value={selectedPerson}
              onChange={setSelectedPerson}
              placeholder="Person"
              accent={selectedPerson === ALL_PEOPLE ? 'neutral' : 'blue'}
              size="sm"
              icon={<User size={14} />}
            />

            <SelectDropdown
              options={typeOptions}
              value={selectedType}
              onChange={setSelectedType}
              placeholder="Type"
              accent={selectedType === ALL_TYPES ? 'neutral' : 'yellow'}
              size="sm"
              icon={<Tag size={14} />}
            />

            <SelectDropdown
              options={[...SORT_OPTIONS]}
              value={sortBy}
              onChange={(val) => setSortBy(val as SortOption)}
              placeholder="Sort order"
              accent="neutral"
              size="sm"
              icon={<ArrowUpDown size={14} />}
              className="col-span-2 sm:col-span-2 lg:col-span-1"
            />
          </div>
        </div>

        {/* Scrollable Quotes Box (Fills remaining height; ONLY this box scrolls) */}
        <section
          aria-label="Quotes archive list"
          className="flex-1 min-h-0 flex flex-col bg-[#121530]/90 border border-white/[0.08] rounded-2xl shadow-[0_14px_40px_rgba(0,0,0,0.35)] overflow-hidden"
        >
          {/* Box Sub-Header */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#0D1027]/90 border-b border-white/[0.07]">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Quote size={13} className="text-blue-400 shrink-0" />
              <span className="font-semibold text-white">
                {displayedQuotes.length}
              </span>
              <span className="text-slate-400">
                {displayedQuotes.length === 1 ? 'quote' : 'quotes'}
                {isFiltered && !loading ? ` of ${quotes.length} total` : ' total'}
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {selectedYear !== ALL_YEARS && (
                <FilterPill
                  label={selectedYear}
                  tone="yellow"
                  onRemove={() => setSelectedYear(ALL_YEARS)}
                />
              )}
              {selectedMonth !== ALL_MONTHS && (
                <FilterPill
                  label={selectedMonth}
                  tone="yellow"
                  onRemove={() => setSelectedMonth(ALL_MONTHS)}
                />
              )}
              {selectedPerson !== ALL_PEOPLE && (
                <FilterPill
                  label={selectedPerson}
                  tone="blue"
                  onRemove={() => setSelectedPerson(ALL_PEOPLE)}
                />
              )}
              {selectedType !== ALL_TYPES && (
                <FilterPill
                  label={selectedType}
                  tone="yellow"
                  onRemove={() => setSelectedType(ALL_TYPES)}
                />
              )}
              {qotmOnly && (
                <FilterPill
                  label="QOTM Only"
                  tone="yellow"
                  onRemove={() => setQotmOnly(false)}
                />
              )}
            </div>
          </div>

          {/* Monthly QOTM Spotlight Bar (shown when a specific month has a crowned QOTM) */}
          {monthQotm && !loading && (
            <Link
              href={
                monthQotm.dbId
                  ? `/viewquote?quote=${encodeURIComponent(monthQotm.dbId)}`
                  : '/viewquotes'
              }
              className="shrink-0 group flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5 bg-gradient-to-r from-yellow-400/[0.13] via-yellow-400/[0.06] to-transparent border-b border-yellow-400/25 hover:from-yellow-400/[0.18] transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-yellow-400 text-[#0B0E1F] text-[11px] font-bold uppercase tracking-wide shrink-0 shadow-[0_0_12px_rgba(250,204,21,0.3)]">
                  <Crown size={11} />
                  <span>{monthQotm.month} QOTM</span>
                </span>
                <p className="text-xs sm:text-sm font-medium text-yellow-50 truncate">
                  {monthQotm.lines.length > 1
                    ? monthQotm.lines
                        .map((l) => `${l.person}: "${l.text}"`)
                        .join(' / ')
                    : `"${monthQotm.lines[0]?.text ?? ''}"`}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="px-2 py-0.5 rounded-md bg-blue-500/20 border border-blue-400/35 text-blue-200 text-[11px] font-semibold">
                  - {monthQotm.people.join(' & ') || 'Unknown'}
                </span>
                <ChevronRight
                  size={14}
                  className="text-yellow-300/75 group-hover:translate-x-0.5 transition-transform"
                />
              </div>
            </Link>
          )}

          {/* Inner Scroll Area */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4">
            {loading ? (
              <div className="h-full flex flex-col items-center justify-center gap-3 text-slate-400 py-12">
                <Loader2 size={24} className="animate-spin text-blue-400" />
                <span className="text-sm">Loading quotes from The Group...</span>
              </div>
            ) : errorMsg ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 py-12">
                <div className="w-12 h-12 rounded-2xl bg-red-500/15 border border-red-500/35 flex items-center justify-center text-red-400 mb-3">
                  <AlertCircle size={22} />
                </div>
                <p className="text-sm font-medium text-red-200 max-w-md">
                  {errorMsg}
                </p>
                <button
                  type="button"
                  onClick={() => fetchQuotes(false)}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-sm text-white transition-colors cursor-pointer"
                >
                  <RefreshCw size={14} />
                  <span>Try Again</span>
                </button>
              </div>
            ) : displayedQuotes.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 py-12">
                <div className="w-12 h-12 rounded-2xl bg-blue-500/12 border border-blue-400/25 flex items-center justify-center text-blue-300 mb-3.5">
                  <Quote size={22} />
                </div>
                <h2 className="text-base font-semibold text-white">
                  No quotes match these filters
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-md">
                  {quotes.length === 0
                    ? 'No quotes have been added yet. Add the first one to start the archive!'
                    : 'Try adjusting your year, month, person, category, or search term — or view all quotes at once.'}
                </p>
                <div className="flex items-center gap-2.5 mt-5">
                  {isFiltered && quotes.length > 0 && (
                    <button
                      type="button"
                      onClick={showAllQuotes}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-400/40 text-blue-200 text-sm font-medium transition-colors cursor-pointer"
                    >
                      <span>Show All {quotes.length} Quotes</span>
                    </button>
                  )}
                  <Link
                    href="/addquote"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-green-500 hover:bg-green-400 text-[#04140B] text-sm font-semibold transition-colors"
                  >
                    <Plus size={15} />
                    <span>Add Quote</span>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {displayedQuotes.map((quote) => (
                  <QuoteCard key={quote.key} quote={quote} />
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}

function QuoteCard({ quote }: { quote: NormalizedQuote }) {
  const isMultiLine = quote.lines.length > 1;
  const dateLabel = [quote.month, quote.year > 0 ? String(quote.year) : '']
    .filter(Boolean)
    .join(' ');

  const cardInner = (
    <article
      className={`group rounded-xl border px-4 py-3.5 transition-all duration-150 shadow-[0_2px_10px_rgba(0,0,0,0.18)] hover:shadow-[0_6px_22px_rgba(0,0,0,0.28)] ${
        quote.isQotm
          ? 'bg-gradient-to-r from-yellow-400/[0.08] via-[#181A39]/95 to-[#181A39]/95 hover:via-[#1E2147] border-yellow-400/45 hover:border-yellow-400/75'
          : 'bg-[#181A39]/90 hover:bg-[#1E2147] border-white/[0.07] hover:border-blue-400/45'
      }`}
    >
      {isMultiLine ? (
        <div className="flex flex-col gap-2.5">
          {/* Header row for multi-person dialogue */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-blue-300/90">
              <MessagesSquare size={12} />
              <span>Dialogue · {quote.lines.length} lines</span>
            </span>

            <div className="flex items-center gap-1.5 flex-wrap">
              {quote.isQotm && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-yellow-400 text-[#0B0E1F]">
                  <Crown size={11} />
                  <span>QOTM</span>
                </span>
              )}
              {quote.isContender && !quote.isQotm && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-400/15 border border-amber-400/35 text-amber-200">
                  <Award size={11} />
                  <span>Contender</span>
                </span>
              )}
              {dateLabel && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#202531] border border-[#3A4358]/80 text-slate-300">
                  {dateLabel}
                </span>
              )}
              {quote.type && (
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getTypeBadgeStyles(
                    quote.type
                  )}`}
                >
                  {quote.type}
                </span>
              )}
              {quote.dbId && (
                <ChevronRight
                  size={15}
                  className="text-slate-500 group-hover:text-blue-300 group-hover:translate-x-0.5 transition-all ml-0.5"
                />
              )}
            </div>
          </div>

          {/* Dialogue lines */}
          <div className="border-l-2 border-blue-400/40 pl-3 space-y-2">
            {quote.lines.map((line, index) => (
              <div
                key={index}
                className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-2.5"
              >
                <span className="inline-flex items-center self-start px-2 py-0.5 rounded-md bg-blue-500/18 border border-blue-400/30 text-blue-200 text-xs font-semibold shrink-0">
                  {line.person || 'Unknown'}
                </span>
                <p className="text-sm sm:text-[15px] text-slate-100 leading-relaxed break-words">
                  &ldquo;{line.text}&rdquo;
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Single quote text + speaker */}
          <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-baseline gap-1.5 sm:gap-3">
            <p className="text-sm sm:text-[15px] text-slate-100 leading-relaxed break-words">
              &ldquo;{quote.lines[0]?.text ?? ''}&rdquo;
            </p>
            <span className="inline-flex items-center self-start sm:self-auto px-2.5 py-0.5 rounded-md bg-blue-500/18 border border-blue-400/30 text-blue-200 text-xs font-semibold shrink-0">
              - {quote.lines[0]?.person || 'Unknown'}
            </span>
          </div>

          {/* Metadata pills */}
          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
            {quote.isQotm && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-yellow-400 text-[#0B0E1F]">
                <Crown size={11} />
                <span>QOTM</span>
              </span>
            )}
            {quote.isContender && !quote.isQotm && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-400/15 border border-amber-400/35 text-amber-200">
                <Award size={11} />
                <span>Contender</span>
              </span>
            )}
            {dateLabel && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#202531] border border-[#3A4358]/80 text-slate-300">
                {dateLabel}
              </span>
            )}
            {quote.type && (
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getTypeBadgeStyles(
                  quote.type
                )}`}
              >
                {quote.type}
              </span>
            )}
            {quote.dbId && (
              <ChevronRight
                size={15}
                className="text-slate-500 group-hover:text-blue-300 group-hover:translate-x-0.5 transition-all ml-0.5"
              />
            )}
          </div>
        </div>
      )}
    </article>
  );

  if (!quote.dbId) {
    return cardInner;
  }

  return (
    <Link
      href={`/viewquote?quote=${encodeURIComponent(quote.dbId)}`}
      className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60 rounded-xl"
    >
      {cardInner}
    </Link>
  );
}

function FilterPill({
  label,
  tone,
  onRemove,
}: {
  label: string;
  tone: 'blue' | 'yellow';
  onRemove: () => void;
}) {
  const styles =
    tone === 'blue'
      ? 'bg-blue-500/15 border-blue-400/30 text-blue-200 hover:bg-blue-500/25'
      : 'bg-yellow-400/15 border-yellow-400/30 text-yellow-200 hover:bg-yellow-400/25';

  return (
    <button
      type="button"
      onClick={onRemove}
      title={`Remove ${label} filter`}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-medium transition-colors cursor-pointer ${styles}`}
    >
      <span>{label}</span>
      <X size={11} className="opacity-75" />
    </button>
  );
}
