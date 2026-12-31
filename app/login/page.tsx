'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  ArrowRight,
} from 'lucide-react';
import { supabase } from '@/app/lib/supabase';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setSubmitting(false);

    if (authError) {
      setError(authError.message);
      setPassword('');
    } else {
      router.push('/');
    }
  };

  return (
    <div className="relative min-h-screen w-full bg-[#010612] text-slate-100 flex items-center justify-center p-4 overflow-hidden">
      {/* Subtle Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_45%_at_50%_0%,rgba(59,130,246,0.16),transparent)]"
      />

      <div className="relative z-10 w-full max-w-md">
        <div className="bg-[#181A39] border border-white/[0.08] rounded-2xl p-7 sm:p-8 shadow-[0_20px_60px_rgba(0,0,0,0.55)]">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center mb-7">
            <div className="p-1.5 rounded-full bg-[#121530] border border-white/[0.08] shadow-lg mb-4">
              <Image
                src="/TheGroupLogo.png"
                alt="The Group Logo"
                width={76}
                height={76}
                priority
                className="rounded-full ring-2 ring-cyan-400/35"
              />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Sign in to The Group
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Enter your credentials to access the quote archive.
            </p>
          </div>

          {error && (
            <div className="flex items-center gap-2.5 px-3.5 py-2.5 mb-5 rounded-xl bg-red-500/15 border border-red-500/35 text-red-200 text-sm">
              <AlertCircle size={17} className="shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5"
              >
                Email
              </label>
              <div className="relative">
                <Mail
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#202531] border border-[#3A4358] focus:border-blue-400 focus:ring-2 focus:ring-blue-500/25 text-sm text-white placeholder:text-slate-500 focus:outline-none transition-all"
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="w-full h-11 pl-10 pr-11 rounded-xl bg-[#202531] border border-[#3A4358] focus:border-blue-400 focus:ring-2 focus:ring-blue-500/25 text-sm text-white placeholder:text-slate-500 focus:outline-none transition-all"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-green-500 hover:bg-green-400 active:scale-[0.99] disabled:opacity-60 disabled:pointer-events-none text-[#04140B] text-sm font-semibold shadow-[0_6px_24px_rgba(34,197,94,0.28)] transition-all cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <p className="text-center text-sm text-slate-400 mt-6">
            Don&apos;t have an account yet?{' '}
            <Link
              href="/signup"
              className="font-medium text-blue-400 hover:text-blue-300 hover:underline transition-colors"
            >
              Sign Up
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
