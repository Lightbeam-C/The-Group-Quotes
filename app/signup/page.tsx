'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  Mail,
  Lock,
  User,
  AtSign,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { supabase } from '@/app/lib/supabase';
import { ACCOUNT_MEMBERS } from '@/app/lib/constants';
import SelectDropdown from '@/app/components/SelectDropdown';

export default function SignupPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [quotedName, setQuotedName] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSignup = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    const trimmedName = name.trim();
    const trimmedUsername = username.trim();

    const { error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          display_name: trimmedName,
          name: trimmedName,
          username: trimmedUsername,
          quoted_name: quotedName,
        },
      },
    });

    setSubmitting(false);

    if (authError) {
      setError(authError.message);
      setPassword('');
    } else {
      router.push('/login');
    }
  };

  return (
    <div className="relative min-h-screen w-full bg-[#010612] text-slate-100 flex items-center justify-center p-4 overflow-hidden">
      {/* Subtle Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_45%_at_50%_0%,rgba(59,130,246,0.16),transparent)]"
      />

      <div className="animate-page-enter relative z-10 w-full max-w-md">
        <div className="bg-[#181A39] border border-white/[0.08] rounded-2xl p-7 sm:p-8 shadow-[0_20px_60px_rgba(0,0,0,0.55)]">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center mb-6">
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
              Join The Group
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              {step === 1
                ? 'Step 1 of 2 — Create your login credentials'
                : 'Step 2 of 2 — Tell us who you are'}
            </p>
          </div>

          {/* Step Indicator */}
          <div className="grid grid-cols-2 gap-2 mb-6">
            <div
              className={`h-1.5 rounded-full transition-colors ${
                step >= 1 ? 'bg-blue-500' : 'bg-white/10'
              }`}
            />
            <div
              className={`h-1.5 rounded-full transition-colors ${
                step >= 2 ? 'bg-blue-500' : 'bg-white/10'
              }`}
            />
          </div>

          {error && (
            <div className="flex items-center gap-2.5 px-3.5 py-2.5 mb-5 rounded-xl bg-red-500/15 border border-red-500/35 text-red-200 text-sm">
              <AlertCircle size={17} className="shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          {step === 1 ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setError('');
                setStep(2);
              }}
              className="space-y-4"
            >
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
                    autoComplete="new-password"
                    placeholder="Choose a password"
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
                className="w-full h-11 mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-green-500 hover:bg-green-400 active:scale-[0.99] text-[#04140B] text-sm font-semibold shadow-[0_6px_24px_rgba(34,197,94,0.28)] transition-all cursor-pointer"
              >
                <span>Continue</span>
                <ArrowRight size={16} />
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignup} className="space-y-4">
              <div>
                <label
                  htmlFor="name"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5"
                >
                  Display Name
                </label>
                <div className="relative">
                  <User
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    id="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Your display name"
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#202531] border border-[#3A4358] focus:border-blue-400 focus:ring-2 focus:ring-blue-500/25 text-sm text-white placeholder:text-slate-500 focus:outline-none transition-all"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="username"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5"
                >
                  Username
                </label>
                <div className="relative">
                  <AtSign
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    id="username"
                    type="text"
                    autoComplete="username"
                    placeholder="Choose a username"
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#202531] border border-[#3A4358] focus:border-blue-400 focus:ring-2 focus:ring-blue-500/25 text-sm text-white placeholder:text-slate-500 focus:outline-none transition-all"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                  Who are you in The Group?
                </label>
                <SelectDropdown
                  options={[...ACCOUNT_MEMBERS]}
                  value={quotedName}
                  onChange={setQuotedName}
                  placeholder="Link to your quote name"
                  accent="blue"
                  icon={<User size={15} />}
                />
                <p className="text-[11px] text-slate-400 mt-1.5">
                  Links your account to quotes attributed to you for personal stats.
                </p>
              </div>

              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="h-11 px-4 inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] hover:bg-white/[0.09] text-slate-300 hover:text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  <ArrowLeft size={15} />
                  <span>Back</span>
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-green-500 hover:bg-green-400 active:scale-[0.99] disabled:opacity-60 disabled:pointer-events-none text-[#04140B] text-sm font-semibold shadow-[0_6px_24px_rgba(34,197,94,0.28)] transition-all cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Creating account...</span>
                    </>
                  ) : (
                    <>
                      <span>Create Account</span>
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          <p className="text-center text-sm text-slate-400 mt-6">
            Already have an account?{' '}
            <Link
              href="/login"
              className="font-medium text-blue-400 hover:text-blue-300 hover:underline transition-colors"
            >
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
