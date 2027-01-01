'use client';

import Link from 'next/link';
import Image from 'next/image';
import {
  Construction,
  ArrowRight,
  LogIn,
  UserPlus,
  Quote,
  Search,
  Crown,
  LayoutDashboard,
} from 'lucide-react';
import { useUser } from '@/app/components/UserContext';

export default function LandingPage() {
  const { user, profile, loading } = useUser();

  return (
    <div className="relative min-h-screen w-full bg-[#010612] text-slate-100 flex flex-col overflow-x-hidden">
      {/* Subtle Ambient Background Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_75%_50%_at_50%_-10%,rgba(59,130,246,0.16),transparent)]"
      />

      {/* Top Public Navbar */}
      <header className="relative z-10 w-full border-b border-white/[0.07] bg-[#010612]/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 group">
            <Image
              src="/TheGroupLogo.png"
              alt="The Group Logo"
              width={36}
              height={36}
              priority
              className="rounded-full ring-2 ring-cyan-400/35 group-hover:ring-cyan-400/65 transition-all"
            />
            <div className="flex flex-col">
              <span className="font-semibold text-sm sm:text-base tracking-tight text-white leading-tight">
                The Group
              </span>
              <span className="text-[11px] text-slate-400 leading-tight">
                Quote Archive
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-2.5">
            {!loading && user ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-green-500 hover:bg-green-400 text-[#04140B] text-xs sm:text-sm font-semibold shadow-[0_6px_20px_rgba(34,197,94,0.25)] transition-all"
              >
                <LayoutDashboard size={15} />
                <span>Go to Dashboard</span>
                <ArrowRight size={14} />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-slate-200 hover:text-white text-xs sm:text-sm font-medium transition-colors"
                >
                  <LogIn size={15} />
                  <span>Sign In</span>
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-green-500 hover:bg-green-400 text-[#04140B] text-xs sm:text-sm font-semibold shadow-[0_6px_20px_rgba(34,197,94,0.25)] transition-all"
                >
                  <UserPlus size={15} />
                  <span>Sign Up</span>
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* Main Hero / Under Construction Section */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-5 sm:px-8 py-12 sm:py-16">
        <div className="animate-page-enter w-full max-w-4xl space-y-8">
          <section className="relative bg-[#181A39] border border-white/[0.08] rounded-3xl p-8 sm:p-12 text-center shadow-[0_24px_70px_rgba(0,0,0,0.55)] overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[radial-gradient(ellipse_70%_70%_at_50%_-20%,rgba(59,130,246,0.18),transparent)]"
            />

            <div className="relative flex flex-col items-center">
              {/* Under Construction Badge */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-yellow-400/15 border border-yellow-400/35 text-yellow-200 text-xs font-semibold uppercase tracking-wider mb-6">
                <Construction size={14} className="text-yellow-400" />
                <span>Home Page Under Construction</span>
              </div>

              {/* Brand Logo Emblem */}
              <div className="p-2 rounded-full bg-[#121530] border border-white/[0.08] shadow-xl mb-6">
                <Image
                  src="/TheGroupLogo.png"
                  alt="The Group Logo"
                  width={88}
                  height={88}
                  priority
                  className="rounded-full ring-2 ring-cyan-400/40"
                />
              </div>

              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white max-w-2xl">
                The Group Quote Archive
              </h1>

              <p className="text-sm sm:text-base text-slate-300/90 mt-4 max-w-xl leading-relaxed">
                Our public homepage is still being built—but the full quote archive, personal stats dashboard, and monthly QOTM showcase are already live for members.
              </p>

              {/* Primary CTAs */}
              <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full sm:w-auto">
                {!loading && user ? (
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-green-500 hover:bg-green-400 text-[#04140B] text-sm font-semibold shadow-[0_8px_28px_rgba(34,197,94,0.3)] transition-all"
                  >
                    <LayoutDashboard size={17} />
                    <span>
                      Continue to Dashboard
                      {profile?.displayName ? ` (${profile.displayName})` : ''}
                    </span>
                    <ArrowRight size={16} />
                  </Link>
                ) : (
                  <>
                    <Link
                      href="/login"
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-green-500 hover:bg-green-400 text-[#04140B] text-sm font-semibold shadow-[0_8px_28px_rgba(34,197,94,0.3)] transition-all"
                    >
                      <LogIn size={17} />
                      <span>Sign In to Your Account</span>
                      <ArrowRight size={16} />
                    </Link>

                    <Link
                      href="/signup"
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#121530] hover:bg-[#1E2147] border border-white/[0.1] hover:border-blue-400/40 text-slate-100 text-sm font-medium transition-all"
                    >
                      <UserPlus size={17} className="text-blue-400" />
                      <span>Create an Account</span>
                    </Link>
                  </>
                )}
              </div>
            </div>
          </section>

          {/* Feature Preview Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FeaturePreviewCard
              icon={<Quote size={18} className="text-green-400" />}
              iconBg="bg-green-500/15 border-green-500/30"
              title="Capture Every Line"
              description="Submit single-line quotes or multi-person group exchanges with live preview and tagging."
            />
            <FeaturePreviewCard
              icon={<Search size={18} className="text-blue-400" />}
              iconBg="bg-blue-500/15 border-blue-400/30"
              title="Filter & Search Archive"
              description="Browse quotes by year, month, member, or category—and open any quote for full details."
            />
            <FeaturePreviewCard
              icon={<Crown size={18} className="text-yellow-400" />}
              iconBg="bg-yellow-400/15 border-yellow-400/35"
              title="Stats & QOTM"
              description="Track your personal quote stats, group leaderboard rank, and monthly QOTM winners."
            />
          </div>
        </div>
      </main>

      {/* Subtle Footer */}
      <footer className="relative z-10 py-5 text-center text-xs text-slate-500 border-t border-white/[0.05]">
        The Group Quotes · Members-only archive
      </footer>
    </div>
  );
}

function FeaturePreviewCard({
  icon,
  iconBg,
  title,
  description,
}: {
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl bg-[#121530]/85 border border-white/[0.07] p-5 shadow-[0_8px_24px_rgba(0,0,0,0.28)]">
      <div
        className={`w-9 h-9 rounded-xl border flex items-center justify-center mb-3.5 ${iconBg}`}
      >
        {icon}
      </div>
      <h2 className="text-sm font-semibold text-white">{title}</h2>
      <p className="text-xs text-slate-400 mt-1 leading-relaxed">
        {description}
      </p>
    </div>
  );
}
