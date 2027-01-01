'use client';

import { Suspense, useState, useEffect, useMemo } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Quote,
  MessagesSquare,
  Pencil,
  Trash2,
  Copy,
  Check,
  Share2,
  Calendar,
  Tag,
  User,
  Hash,
  Clock,
  Plus,
  Save,
  X,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Database,
  Crown,
  Award,
  Shield,
} from 'lucide-react';
import AppShell from '@/app/components/AppShell';
import SelectDropdown from '@/app/components/SelectDropdown';
import { useUser } from '@/app/components/UserContext';
import { supabase } from '@/app/lib/supabase';
import {
  PEOPLE,
  OTHER_SUGGESTIONS,
  MONTHS,
  YEARS,
  TYPES,
  isCorePerson,
  getPersonFilterValue,
  formatSpeakerName,
} from '@/app/lib/constants';
import { replaceDoubleQuotesWithApostrophes } from '@/app/lib/quoteFormatting';

interface QuotePart {
  text: string;
  person: string;
}

interface EditQuotePart {
  text: string;
  person: string;
  customPerson: string;
}

function toEditPart(part: QuotePart): EditQuotePart {
  const trimmed = part.person.trim();
  if (!trimmed) {
    return { text: part.text, person: '', customPerson: '' };
  }
  if (isCorePerson(trimmed)) {
    return {
      text: part.text,
      person: getPersonFilterValue(trimmed),
      customPerson: '',
    };
  }
  const lower = trimmed.toLowerCase();
  return {
    text: part.text,
    person: 'Other',
    customPerson: lower === 'other' || lower === 'unknown' ? '' : trimmed,
  };
}

function resolveEditPartPerson(part: EditQuotePart): string {
  if (part.person === 'Other') {
    const custom = part.customPerson.replace(/\|/g, '').trim();
    return custom || 'Unknown';
  }
  return part.person;
}

type RawQuoteRecord = Record<string, unknown> & {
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
};

const MAX_PARTS = 5;
const STANDARD_KEYS = new Set([
  'id',
  'quoted_person',
  'quote',
  'quote_text',
  'type',
  'month',
  'year',
  'created_at',
  'QOTM?',
  'contender?',
]);

function parseParts(record: RawQuoteRecord): QuotePart[] {
  const rawQuote = String(record.quote ?? record.quote_text ?? '');
  const rawPeople = String(record.quoted_person ?? '');
  const texts = rawQuote
    .split('|')
    .map((t) => replaceDoubleQuotesWithApostrophes(t.trim()));
  const people = rawPeople.split('|').map((p) => p.trim());
  const count = Math.max(texts.length, people.length, 1);

  return Array.from({ length: count }, (_, idx) => ({
    text: texts[idx] ?? '',
    person: formatSpeakerName(people[idx]),
  }));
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

function formatDateTime(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function formatExtraFieldLabel(key: string): string {
  return key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatExtraFieldValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export default function ViewQuotePage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="max-w-4xl mx-auto px-5 sm:px-8 py-7 sm:py-10">
            <div className="bg-[#121530]/90 border border-white/[0.08] rounded-2xl p-14 flex flex-col items-center justify-center gap-3 text-slate-400">
              <Loader2 size={26} className="animate-spin text-blue-400" />
              <span className="text-sm">Loading quote details...</span>
            </div>
          </div>
        }
      >
        <ViewQuoteContent />
      </Suspense>
    </AppShell>
  );
}

function ViewQuoteContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { profile } = useUser();
  const isAdmin = Boolean(profile?.isAdmin);
  const quoteId = (searchParams.get('quote') ?? '').trim();

  const [record, setRecord] = useState<RawQuoteRecord | null>(null);
  const [loading, setLoading] = useState(Boolean(quoteId));
  const [notFound, setNotFound] = useState(!quoteId);
  const [loadError, setLoadError] = useState('');

  // Action states
  const [isEditing, setIsEditing] = useState(false);
  const [copiedQuote, setCopiedQuote] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [statusBanner, setStatusBanner] = useState('');
  const [actionError, setActionError] = useState('');

  // Edit form states
  const [editParts, setEditParts] = useState<EditQuotePart[]>([
    { text: '', person: '', customPerson: '' },
  ]);
  const [editMonth, setEditMonth] = useState('');
  const [editYear, setEditYear] = useState<number>(new Date().getFullYear());
  const [editType, setEditType] = useState('');
  const [editQotm, setEditQotm] = useState(false);
  const [editContender, setEditContender] = useState(false);
  const [saving, setSaving] = useState(false);

  // Delete confirmation modal state
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function fetchQuote() {
      if (!quoteId) {
        setRecord(null);
        setNotFound(true);
        setLoadError('');
        setLoading(false);
        return;
      }

      setLoading(true);
      setNotFound(false);
      setLoadError('');
      setIsEditing(false);

      const { data, error } = await supabase
        .from('quotes')
        .select('*')
        .eq('id', quoteId)
        .maybeSingle();

      if (cancelled) return;

      if (error) {
        setLoadError(error.message || 'Could not load this quote.');
      } else if (!data) {
        setNotFound(true);
      } else {
        setRecord(data as RawQuoteRecord);
      }
      setLoading(false);
    }

    fetchQuote();
    return () => {
      cancelled = true;
    };
  }, [quoteId]);

  useEffect(() => {
    if (!statusBanner) return;
    const timer = setTimeout(() => setStatusBanner(''), 3500);
    return () => clearTimeout(timer);
  }, [statusBanner]);

  useEffect(() => {
    if (!confirmDeleteOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !deleting) {
        setConfirmDeleteOpen(false);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [confirmDeleteOpen, deleting]);

  const parts = useMemo(() => (record ? parseParts(record) : []), [record]);
  const isMultiLine = parts.length > 1;
  const uniqueSpeakers = useMemo(
    () => Array.from(new Set(parts.map((p) => p.person).filter(Boolean))),
    [parts]
  );

  const yearOptions = useMemo(() => {
    const set = new Set<number>([...YEARS]);
    if (record?.year && Number(record.year) > 0) {
      set.add(Number(record.year));
    }
    if (editYear > 0) {
      set.add(editYear);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [record, editYear]);

  const extraFields = useMemo(() => {
    if (!record) return [];
    return Object.entries(record).filter(
      ([key, value]) =>
        !STANDARD_KEYS.has(key) &&
        value !== null &&
        value !== undefined &&
        value !== ''
    );
  }, [record]);

  function startEditing() {
    if (!record) return;
    const currentParts = parseParts(record);
    setEditParts(
      currentParts.length > 0
        ? currentParts.map(toEditPart)
        : [{ text: '', person: '', customPerson: '' }]
    );
    setEditMonth((record.month ?? '').trim() || MONTHS[new Date().getMonth()]);
    setEditYear(Number(record.year) || new Date().getFullYear());
    setEditType((record.type ?? '').trim());
    setEditQotm(Boolean(record['QOTM?']));
    setEditContender(Boolean(record['contender?']));
    setActionError('');
    setStatusBanner('');
    setIsEditing(true);
  }

  function cancelEditing() {
    setIsEditing(false);
    setActionError('');
  }

  function handleEditTextareaChange(
    index: number,
    e: React.ChangeEvent<HTMLTextAreaElement>
  ) {
    const value = e.target.value;
    setEditParts((prev) =>
      prev.map((part, i) => (i === index ? { ...part, text: value } : part))
    );
    if (actionError) setActionError('');
    e.target.style.height = 'auto';
    e.target.style.height = `${e.target.scrollHeight}px`;
  }

  function handleEditPersonChange(index: number, person: string) {
    setEditParts((prev) =>
      prev.map((part, i) =>
        i === index
          ? {
              ...part,
              person,
              customPerson: person === 'Other' ? part.customPerson : '',
            }
          : part
      )
    );
    if (actionError) setActionError('');
  }

  function handleEditCustomPersonChange(index: number, customPerson: string) {
    const cleaned = customPerson.replace(/\|/g, '');
    setEditParts((prev) =>
      prev.map((part, i) =>
        i === index ? { ...part, customPerson: cleaned } : part
      )
    );
    if (actionError) setActionError('');
  }

  function addEditPart() {
    if (editParts.length < MAX_PARTS) {
      setEditParts((prev) => [
        ...prev,
        { text: '', person: '', customPerson: '' },
      ]);
    }
  }

  function removeEditPart(index: number) {
    if (editParts.length > 1) {
      setEditParts((prev) => prev.filter((_, i) => i !== index));
    }
  }

  async function handleSaveEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!record) return;
    setActionError('');

    if (editParts.some((p) => p.text.trim() === '')) {
      setActionError('Please enter text for every quote line before saving.');
      return;
    }
    if (editParts.some((p) => p.person === '')) {
      setActionError('Please select who said each line.');
      return;
    }
    if (!editType) {
      setActionError('Please choose a quote category.');
      return;
    }

    setSaving(true);
    const combinedText = editParts
      .map((part) => replaceDoubleQuotesWithApostrophes(part.text.trim()))
      .join('|');
    const combinedPeople = editParts
      .map((part) => resolveEditPartPerson(part))
      .join('|');

    const updatePayload: Record<string, unknown> = {
      quoted_person: combinedPeople,
      quote: combinedText,
      type: editType,
      month: editMonth,
      year: editYear,
    };

    if (isAdmin) {
      updatePayload['QOTM?'] = editQotm;
      updatePayload['contender?'] = editContender;
    }

    const { data, error } = await supabase
      .from('quotes')
      .update(updatePayload)
      .eq('id', record.id ?? quoteId)
      .select()
      .maybeSingle();

    setSaving(false);

    if (error) {
      setActionError(error.message || 'Could not save changes.');
      return;
    }

    if (!data) {
      setActionError(
        'No rows were updated. Check your Supabase Row Level Security (RLS) UPDATE policy on the quotes table.'
      );
      return;
    }

    setRecord(data as RawQuoteRecord);
    setIsEditing(false);
    setStatusBanner('Quote changes saved!');
  }

  async function handleConfirmDelete() {
    if (!record) return;
    setDeleting(true);
    setDeleteError('');

    const { data, error } = await supabase
      .from('quotes')
      .delete()
      .eq('id', record.id ?? quoteId)
      .select();

    if (error) {
      setDeleting(false);
      setDeleteError(error.message || 'Could not delete this quote.');
      return;
    }

    if (!data || data.length === 0) {
      setDeleting(false);
      setDeleteError(
        'Delete was blocked or the quote was not found. Check your Supabase Row Level Security (RLS) DELETE policy on the quotes table.'
      );
      return;
    }

    router.push('/viewquotes?deleted=1');
  }

  async function handleCopyQuote() {
    if (!record) return;
    const dateStr = [record.month, record.year].filter(Boolean).join(' ');
    const formatted = isMultiLine
      ? parts.map((p) => `${p.person || 'Unknown'}: "${p.text}"`).join('\n') +
        (dateStr ? `\n(${dateStr})` : '')
      : `"${parts[0]?.text ?? ''}" — ${parts[0]?.person || 'Unknown'}${
          dateStr ? ` (${dateStr})` : ''
        }`;

    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedQuote(true);
      setTimeout(() => setCopiedQuote(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  const dateLabel = [
    record?.month ? String(record.month) : '',
    record?.year ? String(record.year) : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="animate-slide-in-right max-w-4xl mx-auto px-5 sm:px-8 py-7 sm:py-10">
      {/* Top Back Navigation & Action Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <Link
          href="/viewquotes"
          className="group inline-flex items-center gap-2 self-start px-3.5 py-2 rounded-xl bg-[#121530] hover:bg-[#1E2147] border border-white/[0.08] text-slate-300 hover:text-white text-sm font-medium transition-all"
        >
          <ArrowLeft
            size={16}
            className="transition-transform duration-200 group-hover:-translate-x-1"
          />
          <span>Back to View Quotes</span>
        </Link>

        {record && !loading && !notFound && (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleCopyQuote}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#121530] hover:bg-[#1E2147] border border-white/[0.08] text-slate-200 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
            >
              {copiedQuote ? (
                <>
                  <Check size={14} className="text-green-400" />
                  <span className="text-green-300">Copied</span>
                </>
              ) : (
                <>
                  <Copy size={14} className="text-slate-400" />
                  <span>Copy Quote</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#121530] hover:bg-[#1E2147] border border-white/[0.08] text-slate-200 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check size={14} className="text-green-400" />
                  <span className="text-green-300">Link Copied</span>
                </>
              ) : (
                <>
                  <Share2 size={14} className="text-slate-400" />
                  <span>Share</span>
                </>
              )}
            </button>

            {!isEditing && (
              <button
                type="button"
                onClick={startEditing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-400/40 text-blue-200 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
              >
                <Pencil size={14} />
                <span>Edit</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setDeleteError('');
                setConfirmDeleteOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-500/12 hover:bg-red-500/22 border border-red-500/35 text-red-200 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
            >
              <Trash2 size={14} />
              <span>Delete</span>
            </button>
          </div>
        )}
      </div>

      {/* Status / Error Banners */}
      {statusBanner && (
        <div className="animate-toast-in flex items-center gap-3 px-4 py-3 mb-5 rounded-xl bg-green-500/15 border border-green-500/35 text-green-300 text-sm font-medium">
          <CheckCircle2 size={18} className="shrink-0 text-green-400" />
          <span>{statusBanner}</span>
        </div>
      )}

      {actionError && (
        <div className="animate-toast-in flex items-center gap-3 px-4 py-3 mb-5 rounded-xl bg-red-500/15 border border-red-500/35 text-red-200 text-sm font-medium">
          <AlertCircle size={18} className="shrink-0 text-red-400" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Loading State */}
      {loading ? (
        <div className="bg-[#121530]/90 border border-white/[0.08] rounded-2xl p-14 flex flex-col items-center justify-center gap-3 text-slate-400">
          <Loader2 size={26} className="animate-spin text-blue-400" />
          <span className="text-sm">Loading quote details...</span>
        </div>
      ) : loadError ? (
        <div className="bg-[#121530]/90 border border-white/[0.08] rounded-2xl p-10 text-center">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-red-500/15 border border-red-500/35 flex items-center justify-center text-red-400 mb-3">
            <AlertCircle size={22} />
          </div>
          <h1 className="text-lg font-semibold text-white">
            Could not load quote
          </h1>
          <p className="text-sm text-slate-400 mt-1">{loadError}</p>
        </div>
      ) : notFound || !record ? (
        <div className="bg-[#121530]/90 border border-white/[0.08] rounded-2xl p-10 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-yellow-400/15 border border-yellow-400/35 flex items-center justify-center text-yellow-400 mb-4">
            <Quote size={26} />
          </div>
          <h1 className="text-xl font-bold text-white">Quote not found</h1>
          <p className="text-sm text-slate-400 mt-1.5 max-w-md mx-auto">
            {quoteId ? (
              <>
                Quote <span className="font-mono text-slate-200">#{quoteId}</span>{' '}
                doesn&apos;t exist or may have been deleted.
              </>
            ) : (
              'No quote ID was provided in the link.'
            )}
          </p>
          <Link
            href="/viewquotes"
            className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-400/40 text-blue-200 text-sm font-medium transition-colors"
          >
            <ArrowLeft size={15} />
            <span>Return to Archive</span>
          </Link>
        </div>
      ) : isEditing ? (
        /* ================= EDIT MODE ================= */
        <form
          onSubmit={handleSaveEdit}
          className="animate-page-enter bg-[#121530]/90 border border-blue-400/30 rounded-2xl p-5 sm:p-7 shadow-[0_14px_40px_rgba(0,0,0,0.35)]"
        >
          <div className="flex items-center justify-between gap-3 pb-4 mb-5 border-b border-white/[0.07]">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-500/15 border border-blue-400/30 text-blue-200 text-xs font-medium mb-1.5">
                <Pencil size={12} />
                <span>Editing Quote #{String(record.id ?? quoteId)}</span>
              </div>
              <h1 className="text-xl font-bold text-white">Edit Quote</h1>
            </div>

            <button
              type="button"
              onClick={cancelEditing}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
              aria-label="Cancel editing"
            >
              <X size={18} />
            </button>
          </div>

          {/* Dialogue Lines Editor */}
          <div className="space-y-3">
            {editParts.map((part, index) => (
              <div
                key={index}
                className="flex flex-col gap-2.5 p-3 rounded-xl bg-[#181A39]/75 border border-white/[0.07]"
              >
                <div className="flex flex-col sm:flex-row items-stretch sm:items-start gap-2.5">
                  <div className="hidden sm:flex items-center justify-center w-7 h-10 rounded-lg bg-[#202531] border border-[#3A4358]/70 text-xs font-mono font-semibold text-slate-400 shrink-0">
                    {String(index + 1).padStart(2, '0')}
                  </div>

                  <textarea
                    value={part.text}
                    onChange={(e) => handleEditTextareaChange(index, e)}
                    rows={2}
                    placeholder="Enter the quote..."
                    className="flex-1 min-h-[42px] bg-[#202531] border border-[#3A4358] focus:border-blue-400 focus:ring-2 focus:ring-blue-500/25 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 resize-y focus:outline-none transition-all leading-relaxed"
                  />

                  <div className="flex items-center gap-2 shrink-0">
                    <SelectDropdown
                      options={[...PEOPLE]}
                      value={part.person}
                      onChange={(val) => handleEditPersonChange(index, val)}
                      placeholder="Who?"
                      accent="blue"
                      icon={<User size={15} />}
                      className="flex-1 sm:w-44"
                    />

                    <button
                      type="button"
                      onClick={() => removeEditPart(index)}
                      disabled={editParts.length === 1}
                      aria-label={`Remove line ${index + 1}`}
                      className="h-[42px] w-[42px] flex items-center justify-center rounded-xl border border-white/[0.08] bg-[#202531] text-slate-400 hover:text-red-300 hover:bg-red-500/15 hover:border-red-500/35 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer shrink-0"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                {part.person === 'Other' && (
                  <div className="animate-toast-in sm:pl-9.5 flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-white/[0.06]">
                    <div className="relative flex-1">
                      <User
                        size={14}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-blue-300/80"
                      />
                      <input
                        type="text"
                        value={part.customPerson}
                        onChange={(e) =>
                          handleEditCustomPersonChange(index, e.target.value)
                        }
                        placeholder="Type person's name (leave blank for Unknown)..."
                        className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#202531] border border-blue-400/40 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/25 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none transition-all"
                      />
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                      <span className="text-[11px] text-slate-400">Quick:</span>
                      {OTHER_SUGGESTIONS.map((name) => {
                        const selected =
                          part.customPerson.trim().toLowerCase() ===
                          name.toLowerCase();
                        return (
                          <button
                            key={name}
                            type="button"
                            onClick={() =>
                              handleEditCustomPersonChange(index, name)
                            }
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                              selected
                                ? 'bg-blue-500/25 border-blue-400/55 text-blue-100'
                                : 'bg-[#202531] border-[#3A4358] text-slate-300 hover:border-blue-400/50 hover:text-white'
                            }`}
                          >
                            {name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {editParts.length < MAX_PARTS && (
            <button
              type="button"
              onClick={addEditPart}
              className="mt-3 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-dashed border-[#3A4358] hover:border-blue-400/60 hover:bg-blue-500/[0.07] text-slate-400 hover:text-blue-200 text-sm font-medium transition-all cursor-pointer"
            >
              <Plus size={16} />
              <span>Add another dialogue line</span>
            </button>
          )}

          {/* Metadata Controls */}
          <div className="mt-6 pt-6 border-t border-white/[0.07] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-3">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Month
              </label>
              <SelectDropdown
                options={[...MONTHS]}
                value={editMonth}
                onChange={setEditMonth}
                placeholder="Month"
                accent="yellow"
                icon={<Calendar size={15} />}
              />
            </div>

            <div className="lg:col-span-3">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Year
              </label>
              <SelectDropdown
                options={yearOptions}
                value={editYear}
                onChange={(val) => setEditYear(Number(val))}
                placeholder="Year"
                accent="yellow"
                icon={<Calendar size={15} />}
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-6">
              <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                <Tag size={12} />
                <span>Category</span>
              </label>
              <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-[#202531] border border-[#3A4358]">
                {TYPES.map((option) => {
                  const active = editType === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setEditType(option)}
                      className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                        active
                          ? 'bg-yellow-400 text-[#0B0E1F] font-semibold shadow-[0_2px_14px_rgba(250,204,21,0.3)]'
                          : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* QOTM & Contender Toggles (Admin Only) */}
          <div className="mt-5 pt-5 border-t border-white/[0.07]">
            {isAdmin ? (
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-yellow-300/90">
                  <Shield size={12} />
                  <span>Admin Honors Controls</span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setEditQotm((prev) => !prev)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                      editQotm
                        ? 'bg-yellow-400 border-yellow-300 text-[#0B0E1F] shadow-[0_2px_14px_rgba(250,204,21,0.3)]'
                        : 'bg-[#202531] border-[#3A4358] text-slate-300 hover:border-yellow-400/50 hover:text-yellow-200'
                    }`}
                  >
                    <Crown size={15} />
                    <span>Quote of the Month (QOTM)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditContender((prev) => !prev)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                      editContender
                        ? 'bg-amber-400/20 border-amber-400/55 text-amber-200'
                        : 'bg-[#202531] border-[#3A4358] text-slate-300 hover:border-amber-400/50 hover:text-amber-200'
                    }`}
                  >
                    <Award size={15} />
                    <span>QOTM Contender</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 text-xs text-slate-400">
                <Shield size={13} className="text-slate-500" />
                <span>
                  Only admins can change Quote of the Month or Contender status. All edits are saved to the 30-day history.
                </span>
              </div>
            )}
          </div>

          {/* Edit Footer */}
          <div className="mt-7 pt-5 border-t border-white/[0.07] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3">
            <button
              type="button"
              onClick={cancelEditing}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 hover:text-white text-sm font-medium transition-colors cursor-pointer"
            >
              <span>Cancel</span>
            </button>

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
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>
        </form>
      ) : (
        /* ================= VIEW MODE ================= */
        <div className="animate-page-enter space-y-5">
          {/* Hero Quote Showcase Card */}
          <section
            className={`relative border rounded-2xl p-6 sm:p-8 shadow-[0_14px_40px_rgba(0,0,0,0.35)] overflow-hidden ${
              record['QOTM?']
                ? 'bg-gradient-to-br from-yellow-400/[0.1] via-[#121530]/95 to-[#121530]/95 border-yellow-400/45'
                : 'bg-[#121530]/95 border-white/[0.08]'
            }`}
          >
            <Quote
              size={84}
              className="pointer-events-none absolute right-5 top-4 text-blue-400/[0.06]"
            />

            {/* Top Badges */}
            <div className="relative flex items-center justify-between gap-2 flex-wrap mb-6">
              <div className="flex items-center gap-2 flex-wrap">
                {Boolean(record['QOTM?']) && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-yellow-400 text-[#0B0E1F] text-xs font-bold shadow-[0_0_16px_rgba(250,204,21,0.35)]">
                    <Crown size={13} />
                    <span>Quote of the Month</span>
                  </span>
                )}

                {Boolean(record['contender?']) && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-200 text-xs font-semibold">
                    <Award size={13} />
                    <span>QOTM Contender</span>
                  </span>
                )}

                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#202531] border border-[#3A4358] text-slate-300 text-xs font-mono font-medium">
                  <Hash size={12} className="text-slate-400" />
                  {String(record.id ?? quoteId)}
                </span>

                {isMultiLine && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/12 border border-blue-400/25 text-blue-300 text-xs font-medium">
                    <MessagesSquare size={12} />
                    <span>Dialogue · {parts.length} lines</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {dateLabel && (
                  <span className="px-3 py-1 rounded-full text-xs font-medium bg-[#202531] border border-[#3A4358] text-slate-200">
                    {dateLabel}
                  </span>
                )}
                {record.type && (
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold border ${getTypeBadgeStyles(
                      String(record.type)
                    )}`}
                  >
                    {String(record.type)}
                  </span>
                )}
              </div>
            </div>

            {/* Quote Content */}
            <div className="relative">
              {isMultiLine ? (
                <div className="border-l-2 border-blue-400/45 pl-4 sm:pl-5 space-y-4">
                  {parts.map((part, idx) => (
                    <div key={idx} className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono text-slate-500">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <Link
                          href={`/viewquotes?person=${encodeURIComponent(
                            getPersonFilterValue(part.person)
                          )}`}
                          className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-blue-500/18 hover:bg-blue-500/30 border border-blue-400/30 text-blue-200 text-xs font-semibold transition-colors"
                        >
                          {part.person || 'Unknown'}
                        </Link>
                      </div>
                      <p className="text-lg sm:text-xl font-medium text-white leading-relaxed break-words">
                        &ldquo;{part.text}&rdquo;
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-4">
                  <blockquote className="text-xl sm:text-2xl font-semibold text-white leading-relaxed break-words">
                    &ldquo;{parts[0]?.text ?? ''}&rdquo;
                  </blockquote>
                  <div>
                    <Link
                      href={`/viewquotes?person=${encodeURIComponent(
                        getPersonFilterValue(parts[0]?.person || '')
                      )}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-500/18 hover:bg-blue-500/30 border border-blue-400/35 text-blue-200 text-sm font-semibold transition-colors"
                    >
                      <User size={14} />
                      <span>- {parts[0]?.person || 'Unknown'}</span>
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Full Stored Details Grid */}
          <section className="bg-[#121530]/90 border border-white/[0.08] rounded-2xl p-5 sm:p-6 shadow-[0_10px_30px_rgba(0,0,0,0.3)]">
            <div className="flex items-center gap-2 mb-4">
              <Database size={15} className="text-blue-400" />
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
                Stored Quote Details
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <DetailTile
                icon={<Hash size={14} className="text-slate-400" />}
                label="Quote ID"
                value={
                  <span className="font-mono text-white">
                    #{String(record.id ?? quoteId)}
                  </span>
                }
              />

              <DetailTile
                icon={<User size={14} className="text-blue-400" />}
                label={uniqueSpeakers.length > 1 ? 'Speakers' : 'Speaker'}
                value={
                  uniqueSpeakers.length > 0 ? (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {uniqueSpeakers.map((speaker) => (
                        <Link
                          key={speaker}
                          href={`/viewquotes?person=${encodeURIComponent(
                            getPersonFilterValue(speaker)
                          )}`}
                          title={`View quotes under ${getPersonFilterValue(speaker)}`}
                          className="px-2 py-0.5 rounded-md bg-blue-500/15 hover:bg-blue-500/28 border border-blue-400/30 text-blue-200 text-xs font-semibold transition-colors"
                        >
                          {speaker}
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <span className="text-slate-400">Unknown</span>
                  )
                }
              />

              <DetailTile
                icon={<Tag size={14} className="text-yellow-400" />}
                label="Category"
                value={
                  record.type ? (
                    <span
                      className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getTypeBadgeStyles(
                        String(record.type)
                      )}`}
                    >
                      {String(record.type)}
                    </span>
                  ) : (
                    <span className="text-slate-400">Uncategorized</span>
                  )
                }
              />

              <DetailTile
                icon={<Calendar size={14} className="text-yellow-400" />}
                label="Quote Date"
                value={
                  <span className="text-white">
                    {dateLabel || 'Not specified'}
                  </span>
                }
              />

              <DetailTile
                icon={<MessagesSquare size={14} className="text-blue-400" />}
                label="Format"
                value={
                  <span className="text-white">
                    {isMultiLine
                      ? `Dialogue (${parts.length} lines)`
                      : 'Single-line quote'}
                  </span>
                }
              />

              <DetailTile
                icon={<Crown size={14} className="text-yellow-400" />}
                label="Honors"
                value={
                  Boolean(record['QOTM?']) ? (
                    <span className="inline-flex items-center gap-1 text-yellow-300 font-semibold">
                      <Crown size={13} />
                      <span>Quote of the Month</span>
                    </span>
                  ) : Boolean(record['contender?']) ? (
                    <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                      <Award size={13} />
                      <span>QOTM Contender</span>
                    </span>
                  ) : (
                    <span className="text-slate-400">Standard quote</span>
                  )
                }
              />

              <DetailTile
                icon={<Clock size={14} className="text-slate-400" />}
                label="Added To Archive"
                value={
                  <span className="text-white">
                    {record.created_at
                      ? formatDateTime(String(record.created_at))
                      : 'Not recorded'}
                  </span>
                }
              />

              {extraFields.map(([key, val]) => (
                <DetailTile
                  key={key}
                  icon={<Database size={14} className="text-slate-400" />}
                  label={formatExtraFieldLabel(key)}
                  value={
                    <span className="text-white break-all">
                      {formatExtraFieldValue(val)}
                    </span>
                  }
                />
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ================= DELETE CONFIRMATION MODAL ================= */}
      {confirmDeleteOpen && record && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div
            className="animate-backdrop-in fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => {
              if (!deleting) setConfirmDeleteOpen(false);
            }}
          />

          <div className="animate-modal-in relative z-10 w-full max-w-md bg-[#181A39] border border-red-500/30 rounded-2xl p-6 shadow-[0_24px_70px_rgba(0,0,0,0.7)]">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-red-500/15 border border-red-500/35 flex items-center justify-center text-red-400 shrink-0">
                <AlertTriangle size={22} />
              </div>

              <div className="min-w-0 flex-1">
                <h2
                  id="delete-modal-title"
                  className="text-lg font-bold text-white"
                >
                  Delete Quote #{String(record.id ?? quoteId)}?
                </h2>
                <p className="text-sm text-slate-400 mt-1 leading-relaxed">
                  This quote will be removed from the archive and stored in the Admin Trash, where an administrator can restore it for up to 30 days.
                </p>
              </div>
            </div>

            {/* Preview of quote being deleted */}
            <div className="mt-4 p-3.5 rounded-xl bg-[#0D1027] border border-white/[0.07] text-xs sm:text-sm text-slate-300 line-clamp-3">
              &ldquo;{parts[0]?.text ?? ''}&rdquo;{' '}
              <span className="text-blue-300 font-medium">
                — {parts[0]?.person || 'Unknown'}
              </span>
              {isMultiLine && (
                <span className="text-slate-500">
                  {' '}
                  (+{parts.length - 1} more{' '}
                  {parts.length - 1 === 1 ? 'line' : 'lines'})
                </span>
              )}
            </div>

            {deleteError && (
              <div className="mt-3 flex items-center gap-2 px-3 py-2 rounded-xl bg-red-500/15 border border-red-500/35 text-red-200 text-xs">
                <AlertCircle size={15} className="shrink-0 text-red-400" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteOpen(false)}
                className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-slate-200 text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white text-sm font-semibold shadow-[0_6px_20px_rgba(220,38,38,0.35)] transition-all cursor-pointer"
              >
                {deleting ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={15} />
                    <span>Yes, Delete Quote</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DetailTile({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="rounded-xl bg-[#181A39]/80 border border-white/[0.07] p-3.5">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
        {icon}
        <span>{label}</span>
      </div>
      <div className="text-sm font-medium">{value}</div>
    </div>
  );
}
