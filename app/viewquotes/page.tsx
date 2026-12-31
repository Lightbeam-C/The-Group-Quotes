'use client';

import Link from 'next/link';
import { TextAlignStart, Construction, Plus } from 'lucide-react';
import AppShell from '@/app/components/AppShell';

export default function ViewQuotesPage() {
  return (
    <AppShell>
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-7 sm:py-10 h-full flex flex-col">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/12 border border-blue-400/25 text-blue-300 text-xs font-medium mb-3">
              <TextAlignStart size={13} />
              <span>Quotes / Archive</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              View Quotes
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Explore, filter, and relive every recorded quote from The Group.
            </p>
          </div>

          <Link
            href="/addquote"
            className="inline-flex items-center justify-center gap-2 self-start sm:self-auto px-4 py-2.5 rounded-xl bg-green-500 hover:bg-green-400 text-[#04140B] text-sm font-semibold shadow-[0_6px_24px_rgba(34,197,94,0.25)] transition-all"
          >
            <Plus size={16} />
            <span>Add Quote</span>
          </Link>
        </div>

        {/* Under Construction Card */}
        <div className="flex-1 flex items-center justify-center">
          <div className="w-full max-w-lg text-center bg-[#121530]/90 border border-white/[0.08] rounded-2xl p-8 sm:p-10 shadow-[0_14px_40px_rgba(0,0,0,0.35)]">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-yellow-400/15 border border-yellow-400/35 flex items-center justify-center mb-5">
              <Construction size={28} className="text-yellow-400" />
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-yellow-400/15 border border-yellow-400/30 text-yellow-200 text-[11px] font-semibold uppercase tracking-wider mb-3">
              Under Construction
            </div>
            <h2 className="text-xl font-semibold text-white">
              The Quote Archive is Coming Soon
            </h2>
            <p className="text-sm text-slate-400 mt-2 leading-relaxed">
              This page is currently being built. You can already submit new quotes and they&apos;ll be waiting here once the archive view goes live.
            </p>
            <div className="mt-6">
              <Link
                href="/addquote"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-400/40 text-blue-200 text-sm font-medium transition-colors"
              >
                <Plus size={16} />
                <span>Add a Quote Now</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
