'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  House,
  Plus,
  TextAlignStart,
  ArrowRight,
  Construction,
  Loader2,
} from 'lucide-react';
import AppShell from '@/app/components/AppShell';
import { supabase } from '@/app/lib/supabase';

export default function HomePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function checkUser() {
      const { data } = await supabase.auth.getSession();

      if (!data.session) {
        router.push('/login');
      } else {
        setLoading(false);
      }
    }
    checkUser();
  }, [router]);

  if (loading) {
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
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-7 sm:py-10">
        {/* Page Header */}
        <div className="mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/12 border border-blue-400/25 text-blue-300 text-xs font-medium mb-3">
            <House size={13} />
            <span>Overview / Home</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Welcome to The Group Quotes
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Your shared archive for memorable moments, out-of-context lines, and group lore.
          </p>
        </div>

        {/* Under Construction Feature Banner */}
        <div className="bg-[#121530]/90 border border-white/[0.08] rounded-2xl p-6 sm:p-8 shadow-[0_14px_40px_rgba(0,0,0,0.35)] mb-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="w-12 h-12 rounded-2xl bg-yellow-400/15 border border-yellow-400/35 flex items-center justify-center shrink-0">
              <Construction size={24} className="text-yellow-400" />
            </div>
            <div className="flex-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-yellow-400/15 border border-yellow-400/30 text-yellow-200 text-[11px] font-semibold uppercase tracking-wider mb-2">
                Under Construction
              </div>
              <h2 className="text-lg font-semibold text-white">
                Dashboard highlights are on the way
              </h2>
              <p className="text-sm text-slate-400 mt-1 leading-relaxed">
                We&apos;re building stats, featured quotes, and leaderboards for this home view. In the meantime, jump straight into adding or browsing quotes below.
              </p>
            </div>
          </div>
        </div>

        {/* Quick Navigation Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Link
            href="/addquote"
            className="group flex flex-col justify-between p-5 rounded-2xl bg-[#121530]/90 border border-white/[0.08] hover:border-blue-400/45 hover:bg-[#15193A] transition-all duration-200 shadow-[0_10px_28px_rgba(0,0,0,0.28)]"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-green-500/15 border border-green-500/30 flex items-center justify-center text-green-400 mb-4">
                <Plus size={20} />
              </div>
              <h3 className="text-base font-semibold text-white group-hover:text-blue-200 transition-colors">
                Add a New Quote
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 mt-1 leading-relaxed">
                Submit a single quote or multi-line group dialogue with date and category tags.
              </p>
            </div>
            <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-green-400 group-hover:translate-x-0.5 transition-transform">
              <span>Open quote composer</span>
              <ArrowRight size={14} />
            </div>
          </Link>

          <Link
            href="/viewquotes"
            className="group flex flex-col justify-between p-5 rounded-2xl bg-[#121530]/90 border border-white/[0.08] hover:border-blue-400/45 hover:bg-[#15193A] transition-all duration-200 shadow-[0_10px_28px_rgba(0,0,0,0.28)]"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-400/30 flex items-center justify-center text-blue-400 mb-4">
                <TextAlignStart size={20} />
              </div>
              <h3 className="text-base font-semibold text-white group-hover:text-blue-200 transition-colors">
                View Quotes Archive
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 mt-1 leading-relaxed">
                Browse through saved quotes from The Group by person, month, year, and category.
              </p>
            </div>
            <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400 group-hover:translate-x-0.5 transition-transform">
              <span>Go to archive</span>
              <ArrowRight size={14} />
            </div>
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
