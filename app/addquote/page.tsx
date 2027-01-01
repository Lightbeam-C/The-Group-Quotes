'use client';

import { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  Quote,
  Calendar,
  Tag,
  User,
  Send,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import AppShell from '@/app/components/AppShell';
import SelectDropdown from '@/app/components/SelectDropdown';
import { supabase } from '@/app/lib/supabase';
import { replaceDoubleQuotesWithApostrophes } from '@/app/lib/quoteFormatting';
import {
  PEOPLE,
  OTHER_SUGGESTIONS,
  TYPES,
  YEARS,
  MONTHS,
} from '@/app/lib/constants';

interface QuotePart {
  text: string;
  person: string;
  customPerson: string;
}

const MAX_PARTS = 5;

function resolvePartPerson(part: QuotePart): string {
  if (part.person === 'Other') {
    const custom = part.customPerson.replace(/\|/g, '').trim();
    return custom || 'Unknown';
  }
  return part.person;
}

export default function AddQuotePage() {
  const now = new Date();
  const defaultMonth = now.toLocaleString('en-US', { month: 'long' });
  const defaultYear = now.getFullYear();

  const [quoteParts, setQuoteParts] = useState<QuotePart[]>([
    { text: '', person: '', customPerson: '' },
  ]);
  const [type, setType] = useState('');
  const [month, setMonth] = useState(defaultMonth);
  const [year, setYear] = useState(defaultYear);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => setSuccess(false), 3500);
    return () => clearTimeout(timer);
  }, [success]);

  function handleTextareaChange(
    index: number,
    e: React.ChangeEvent<HTMLTextAreaElement>
  ) {
    const value = e.target.value;
    setQuoteParts((prev) =>
      prev.map((part, i) => (i === index ? { ...part, text: value } : part))
    );
    if (errorMsg) setErrorMsg('');

    e.target.style.height = 'auto';
    e.target.style.height = `${e.target.scrollHeight}px`;
  }

  function handlePersonChange(index: number, person: string) {
    setQuoteParts((prev) =>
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
    if (errorMsg) setErrorMsg('');
  }

  function handleCustomPersonChange(index: number, customPerson: string) {
    const cleaned = customPerson.replace(/\|/g, '');
    setQuoteParts((prev) =>
      prev.map((part, i) =>
        i === index ? { ...part, customPerson: cleaned } : part
      )
    );
    if (errorMsg) setErrorMsg('');
  }

  function addQuotePart() {
    if (quoteParts.length < MAX_PARTS) {
      setQuoteParts((prev) => [
        ...prev,
        { text: '', person: '', customPerson: '' },
      ]);
    }
  }

  function removeQuotePart(index: number) {
    if (quoteParts.length > 1) {
      setQuoteParts((prev) => prev.filter((_, i) => i !== index));
    }
  }

  function handleReset() {
    setQuoteParts([{ text: '', person: '', customPerson: '' }]);
    setType('');
    setMonth(defaultMonth);
    setYear(defaultYear);
    setErrorMsg('');
    setSuccess(false);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg('');

    const hasEmptyText = quoteParts.some((part) => part.text.trim() === '');
    if (hasEmptyText) {
      setErrorMsg('Please enter text for every quote line before submitting.');
      return;
    }

    const hasMissingPerson = quoteParts.some((part) => part.person === '');
    if (hasMissingPerson) {
      setErrorMsg('Please select who said each line.');
      return;
    }

    if (!type) {
      setErrorMsg('Please choose a quote category (Sus, Non Sus, or Misheard).');
      return;
    }

    setSubmitting(true);
    const combinedText = quoteParts
      .map((part) => replaceDoubleQuotesWithApostrophes(part.text.trim()))
      .join('|');
    const combinedPeople = quoteParts
      .map((part) => resolvePartPerson(part))
      .join('|');

    const { error } = await supabase.from('quotes').insert({
      quoted_person: combinedPeople,
      quote: combinedText,
      type,
      month,
      year,
    });

    setSubmitting(false);

    if (error) {
      setErrorMsg(error.message || 'Could not save the quote. Please try again.');
    } else {
      setSuccess(true);
      setQuoteParts([{ text: '', person: '', customPerson: '' }]);
      setType('');
    }
  }

  const hasPreviewContent = quoteParts.some(
    (part) => part.text.trim() !== '' || part.person !== ''
  );

  return (
    <AppShell>
      <div className="animate-page-enter max-w-4xl mx-auto px-5 sm:px-8 py-7 sm:py-10">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/12 border border-blue-400/25 text-blue-300 text-xs font-medium mb-3">
              <Quote size={13} />
              <span>Quotes / New Entry</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Add a Quote
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Record a standout one-liner or a multi-person exchange for The Group archive.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-1.5 rounded-xl bg-[#121530] border border-white/[0.08] text-xs font-medium text-slate-300">
            <span className="w-2 h-2 rounded-full bg-blue-400" />
            <span>
              {quoteParts.length} / {MAX_PARTS} {quoteParts.length === 1 ? 'line' : 'lines'}
            </span>
          </div>
        </div>

        {/* Status Alerts */}
        <div
          className={`transition-all duration-300 ease-in-out grid ${
            success
              ? 'grid-rows-[1fr] opacity-100 mb-5'
              : 'grid-rows-[0fr] opacity-0 mb-0 pointer-events-none'
          }`}
        >
          <div className="overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-green-500/15 border border-green-500/35 text-green-300 text-sm font-medium">
              <CheckCircle2 size={18} className="shrink-0 text-green-400" />
              <span>Quote added to The Group archive!</span>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-3 px-4 py-3 mb-5 rounded-xl bg-red-500/15 border border-red-500/35 text-red-200 text-sm font-medium">
            <AlertCircle size={18} className="shrink-0 text-red-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Main Form Card */}
        <form
          onSubmit={handleSubmit}
          className="bg-[#121530]/90 border border-white/[0.08] rounded-2xl p-5 sm:p-7 shadow-[0_14px_40px_rgba(0,0,0,0.35)]"
        >
          {/* Section 1: Quote Dialogue Lines */}
          <div>
            <div className="flex items-center justify-between mb-3.5">
              <div>
                <h2 className="text-sm font-semibold text-white">Quote Dialogue</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Enter what was said and attribute each line to a member.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {quoteParts.map((part, index) => (
                <div
                  key={index}
                  className="group flex flex-col gap-2.5 p-3 rounded-xl bg-[#181A39]/75 border border-white/[0.07] hover:border-white/[0.12] transition-colors"
                >
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-start gap-2.5">
                    {/* Line Number Badge */}
                    <div className="hidden sm:flex items-center justify-center w-7 h-10 rounded-lg bg-[#202531] border border-[#3A4358]/70 text-xs font-mono font-semibold text-slate-400 shrink-0">
                      {String(index + 1).padStart(2, '0')}
                    </div>

                    {/* Quote Textarea */}
                    <textarea
                      value={part.text}
                      onChange={(e) => handleTextareaChange(index, e)}
                      rows={1}
                      placeholder={
                        index === 0
                          ? 'Enter the quote...'
                          : `Enter line ${index + 1}...`
                      }
                      className="flex-1 min-h-[42px] bg-[#202531] border border-[#3A4358] focus:border-blue-400 focus:ring-2 focus:ring-blue-500/25 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 resize-none overflow-hidden focus:outline-none transition-all leading-relaxed"
                    />

                    {/* Speaker Dropdown + Remove Button */}
                    <div className="flex items-center gap-2 shrink-0">
                      <SelectDropdown
                        options={[...PEOPLE]}
                        value={part.person}
                        onChange={(val) => handlePersonChange(index, val)}
                        placeholder="Who?"
                        accent="blue"
                        icon={<User size={15} />}
                        className="flex-1 sm:w-44"
                      />

                      <button
                        type="button"
                        onClick={() => removeQuotePart(index)}
                        disabled={quoteParts.length === 1}
                        title={
                          quoteParts.length === 1
                            ? 'At least one quote line is required'
                            : 'Remove line'
                        }
                        aria-label={`Remove quote line ${index + 1}`}
                        className="h-[42px] w-[42px] flex items-center justify-center rounded-xl border border-white/[0.08] bg-[#202531] text-slate-400 hover:text-red-300 hover:bg-red-500/15 hover:border-red-500/35 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer shrink-0"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  {/* Custom Name Input when "Other" is selected */}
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
                            handleCustomPersonChange(index, e.target.value)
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
                              onClick={() => handleCustomPersonChange(index, name)}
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

            {quoteParts.length < MAX_PARTS && (
              <button
                type="button"
                onClick={addQuotePart}
                className="mt-3 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-dashed border-[#3A4358] hover:border-blue-400/60 bg-transparent hover:bg-blue-500/[0.07] text-slate-400 hover:text-blue-200 text-sm font-medium transition-all cursor-pointer"
              >
                <Plus size={16} />
                <span>Add another dialogue line</span>
              </button>
            )}
          </div>

          {/* Section 2: Metadata (Month, Year, Category) */}
          <div className="mt-7 pt-6 border-t border-white/[0.07]">
            <h2 className="text-sm font-semibold text-white mb-3.5">
              Details &amp; Classification
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4">
              {/* Month */}
              <div className="lg:col-span-3">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Month
                </label>
                <SelectDropdown
                  options={[...MONTHS]}
                  value={month}
                  onChange={setMonth}
                  placeholder="Month"
                  accent="yellow"
                  icon={<Calendar size={15} />}
                />
              </div>

              {/* Year */}
              <div className="lg:col-span-3">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Year
                </label>
                <SelectDropdown
                  options={[...YEARS]}
                  value={year}
                  onChange={(val) => setYear(Number(val))}
                  placeholder="Year"
                  accent="yellow"
                  icon={<Calendar size={15} />}
                />
              </div>

              {/* Category / Type Segmented Control */}
              <div className="sm:col-span-2 lg:col-span-6">
                <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  <Tag size={12} />
                  <span>Category</span>
                </label>
                <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-[#202531] border border-[#3A4358]">
                  {TYPES.map((option) => {
                    const active = type === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => {
                          setType(option);
                          if (errorMsg) setErrorMsg('');
                        }}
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
          </div>

          {/* Section 3: Live Preview */}
          <div className="mt-7 pt-6 border-t border-white/[0.07]">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Live Preview
              </span>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-yellow-400/12 border border-yellow-400/30 text-yellow-200">
                  {month} {year}
                </span>
                {type && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-yellow-400 text-[#0B0E1F]">
                    {type}
                  </span>
                )}
              </div>
            </div>

            <div className="relative rounded-xl bg-[#0B0F24]/90 border border-white/[0.07] p-4 sm:p-5 overflow-hidden">
              <Quote
                size={44}
                className="pointer-events-none absolute right-4 top-3 text-blue-400/[0.07]"
              />
              {hasPreviewContent ? (
                <div className="relative space-y-2.5">
                  {quoteParts.map((part, idx) => (
                    <div
                      key={idx}
                      className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-4"
                    >
                      <p className="text-sm sm:text-[15px] text-slate-100 leading-relaxed">
                        {part.text.trim() ? (
                          <>
                            &ldquo;
                            {replaceDoubleQuotesWithApostrophes(part.text.trim())}
                            &rdquo;
                          </>
                        ) : (
                          <span className="italic text-slate-500">
                            (empty line)
                          </span>
                        )}
                      </p>
                      <span className="text-xs font-semibold text-blue-400 shrink-0">
                        — {resolvePartPerson(part) || 'Unknown'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500 italic">
                  Start typing a quote above to see how it will appear in the archive...
                </p>
              )}
            </div>
          </div>

          {/* Form Footer Actions */}
          <div className="mt-7 pt-5 border-t border-white/[0.07] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 hover:text-white text-sm font-medium transition-colors cursor-pointer"
            >
              <RotateCcw size={15} />
              <span>Reset Form</span>
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-green-500 hover:bg-green-400 active:scale-[0.99] disabled:opacity-60 disabled:pointer-events-none text-[#04140B] text-sm font-semibold shadow-[0_6px_24px_rgba(34,197,94,0.28)] transition-all cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Submitting...</span>
                </>
              ) : (
                <>
                  <Send size={15} />
                  <span>Submit Quote</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
