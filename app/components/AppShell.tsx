'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
  House,
  Plus,
  TextAlignStart,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Shield,
} from 'lucide-react';
import { useSidebar } from './SidebarContext';
import { useUser } from './UserContext';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

const mainNav: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: House },
];

const quotesNav: NavItem[] = [
  { label: 'Add Quote', href: '/addquote', icon: Plus },
  { label: 'View Quotes', href: '/viewquotes', icon: TextAlignStart },
];

const adminNav: NavItem[] = [
  { label: 'Admin Panel', href: '/admin', icon: Shield },
];

export default function AppShell({
  children,
  noScroll = false,
}: {
  children: React.ReactNode;
  noScroll?: boolean;
}) {
  const pathname = usePathname();
  const { isOpen, toggle } = useSidebar();
  const { profile } = useUser();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#010612] text-slate-100 flex flex-col md:flex-row p-2.5 sm:p-3 gap-2.5 sm:gap-3">
      {/* Mobile Top Bar */}
      <header className="md:hidden flex items-center justify-between px-4 py-3 rounded-2xl bg-[#181A39] border border-white/[0.08] shrink-0">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <Image
            src="/TheGroupLogo.png"
            alt="The Group Logo"
            width={32}
            height={32}
            className="rounded-full ring-2 ring-cyan-400/30"
          />
          <span className="font-semibold tracking-tight text-white">The Group</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation menu"
          className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 hover:text-white transition-colors"
        >
          <Menu size={20} />
        </button>
      </header>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="animate-backdrop-in fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="animate-drawer-in relative z-10 w-68 max-w-[82vw] h-full bg-[#181A39] border-r border-white/[0.08] p-4 flex flex-col shadow-2xl">
            <div className="flex items-center justify-between pb-4 mb-2 border-b border-white/[0.08]">
              <Link
                href="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-3"
              >
                <Image
                  src="/TheGroupLogo.png"
                  alt="The Group Logo"
                  width={36}
                  height={36}
                  className="rounded-full ring-2 ring-cyan-400/30"
                />
                <div className="flex flex-col">
                  <span className="font-semibold text-sm text-white leading-tight">
                    The Group
                  </span>
                  <span className="text-[11px] text-slate-400">Quote Archive</span>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <nav className="flex-1 flex flex-col gap-1 mt-2">
              {mainNav.map((item) => (
                <SidebarLink
                  key={item.href}
                  item={item}
                  active={pathname === item.href}
                  expanded={true}
                  onNavigate={() => setMobileOpen(false)}
                />
              ))}
              <SidebarDivider label="Quotes" expanded={true} />
              {quotesNav.map((item) => (
                <SidebarLink
                  key={item.href}
                  item={item}
                  active={
                    pathname === item.href ||
                    (item.href === '/viewquotes' && pathname === '/viewquote')
                  }
                  expanded={true}
                  onNavigate={() => setMobileOpen(false)}
                />
              ))}

              {profile?.isAdmin && (
                <>
                  <SidebarDivider label="Admin" expanded={true} />
                  {adminNav.map((item) => (
                    <SidebarLink
                      key={item.href}
                      item={item}
                      active={pathname === item.href}
                      expanded={true}
                      onNavigate={() => setMobileOpen(false)}
                    />
                  ))}
                </>
              )}
            </nav>

            {profile && (
              <div className="pt-3 border-t border-white/[0.08]">
                <Link
                  href="/profile"
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-all ${
                    pathname === '/profile'
                      ? 'bg-blue-500/15 border-blue-400/30 text-white'
                      : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.07] text-slate-200'
                  }`}
                >
                  <span className="w-8 h-8 rounded-full bg-blue-500/20 border border-blue-400/40 text-blue-200 text-xs font-bold flex items-center justify-center shrink-0">
                    {profile.initials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate leading-tight">
                      {profile.displayName}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {profile.username ? `@${profile.username}` : profile.email}
                    </p>
                  </div>
                </Link>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Desktop Collapsible Sidebar */}
      <aside
        aria-label="Main navigation"
        className={`hidden md:flex flex-col shrink-0 h-full bg-[#181A39] border border-white/[0.08] rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.45)] transition-[width] duration-300 ease-in-out select-none relative z-30 ${
          isOpen ? 'w-64' : 'w-[76px]'
        }`}
      >
        {/* Brand Header & Collapse Toggle */}
        <div
          className={`flex items-center border-b border-white/[0.07] transition-all duration-300 ${
            isOpen ? 'justify-between px-4 py-4' : 'flex-col gap-3 px-2 py-4'
          }`}
        >
          <Link
            href="/dashboard"
            className={`flex items-center gap-3 min-w-0 group ${
              isOpen ? '' : 'justify-center'
            }`}
          >
            <div className="relative shrink-0">
              <Image
                src="/TheGroupLogo.png"
                alt="The Group Logo"
                width={36}
                height={36}
                className="rounded-full ring-2 ring-cyan-400/30 group-hover:ring-cyan-400/60 transition-all"
              />
            </div>
            <div
              className={`flex flex-col overflow-hidden whitespace-nowrap transition-all duration-300 ${
                isOpen ? 'opacity-100 max-w-[140px]' : 'opacity-0 max-w-0 hidden'
              }`}
            >
              <span className="font-semibold text-[15px] tracking-tight text-white leading-tight">
                The Group
              </span>
              <span className="text-[11px] font-medium text-slate-400">
                Quote Archive
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={toggle}
            title={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            aria-label={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            aria-expanded={isOpen}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.08] border border-transparent hover:border-white/[0.08] transition-all cursor-pointer shrink-0"
          >
            {isOpen ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 flex flex-col gap-1 p-3">
          {mainNav.map((item) => (
            <SidebarLink
              key={item.href}
              item={item}
              active={pathname === item.href}
              expanded={isOpen}
            />
          ))}

          <SidebarDivider label="Quotes" expanded={isOpen} />

          {quotesNav.map((item) => (
            <SidebarLink
              key={item.href}
              item={item}
              active={
                pathname === item.href ||
                (item.href === '/viewquotes' && pathname === '/viewquote')
              }
              expanded={isOpen}
            />
          ))}

          {profile?.isAdmin && (
            <>
              <SidebarDivider label="Admin" expanded={isOpen} />
              {adminNav.map((item) => (
                <SidebarLink
                  key={item.href}
                  item={item}
                  active={pathname === item.href}
                  expanded={isOpen}
                />
              ))}
            </>
          )}
        </nav>

        {/* Bottom Footer / Account Profile */}
        {profile && (
          <div className="p-3 border-t border-white/[0.07]">
            <Link
              href="/profile"
              aria-current={pathname === '/profile' ? 'page' : undefined}
              className={`group relative flex items-center rounded-xl border transition-all duration-200 ${
                isOpen ? 'gap-2.5 px-2.5 py-2' : 'justify-center p-1.5'
              } ${
                pathname === '/profile'
                  ? 'bg-blue-500/15 border-blue-400/35 text-white'
                  : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.07] hover:border-white/[0.12] text-slate-200'
              }`}
            >
              <span className="w-8 h-8 rounded-full bg-blue-500/20 border border-blue-400/40 text-blue-200 text-xs font-bold flex items-center justify-center shrink-0">
                {profile.initials}
              </span>
              <div
                className={`min-w-0 flex-1 overflow-hidden whitespace-nowrap transition-all duration-300 ${
                  isOpen ? 'opacity-100 max-w-[150px]' : 'opacity-0 max-w-0 hidden'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-semibold text-white truncate leading-tight">
                    {profile.displayName}
                  </p>
                  {profile.isAdmin && (
                    <Shield
                      size={11}
                      className="text-yellow-400 shrink-0"
                      aria-label="Administrator"
                    />
                  )}
                </div>
                <p className="text-[11px] text-slate-400 truncate">
                  {profile.quotedName
                    ? `Linked: ${profile.quotedName}`
                    : profile.username
                      ? `@${profile.username}`
                      : 'Set up profile'}
                </p>
              </div>

              {!isOpen && (
                <span className="pointer-events-none absolute left-full ml-3 px-2.5 py-1.5 rounded-lg bg-[#202531] text-slate-100 text-xs font-medium whitespace-nowrap border border-white/10 shadow-xl opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 z-50">
                  {profile.displayName} · Profile
                </span>
              )}
            </Link>
          </div>
        )}
      </aside>

      {/* Main Content Surface */}
      <main className="relative flex-1 min-w-0 h-full bg-[#181A39] border border-white/[0.08] rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.45)] overflow-hidden flex flex-col">
        {/* Subtle ambient top glow matching the midnight-indigo palette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(ellipse_80%_60%_at_50%_-20%,rgba(59,130,246,0.14),transparent)]"
        />
        <div
          data-scroll-container="true"
          className={`relative z-10 flex-1 min-h-0 ${
            noScroll ? 'overflow-hidden flex flex-col' : 'overflow-y-auto'
          }`}
        >
          {children}
        </div>
      </main>
    </div>
  );
}

function SidebarDivider({
  label,
  expanded,
}: {
  label: string;
  expanded: boolean;
}) {
  if (!expanded) {
    return (
      <div className="my-2.5 flex justify-center" role="separator">
        <span className="w-7 h-px bg-white/10 rounded-full" />
      </div>
    );
  }

  return (
    <div
      role="separator"
      className="flex items-center gap-2.5 px-2 pt-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400/80"
    >
      <span className="shrink-0">{label}</span>
      <span className="flex-1 h-px bg-white/[0.08]" />
    </div>
  );
}

function SidebarLink({
  item,
  active,
  expanded,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  expanded: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={`group relative flex items-center rounded-xl text-sm font-medium transition-all duration-200 ${
        expanded ? 'gap-3 px-3 py-2.5' : 'justify-center p-2.5'
      } ${
        active
          ? 'bg-blue-500/15 text-white border border-blue-400/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
          : 'text-slate-400 hover:text-white hover:bg-white/[0.06] border border-transparent'
      }`}
    >
      {active && (
        <span
          aria-hidden="true"
          className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-blue-400 shadow-[0_0_10px_rgba(96,165,250,0.8)]"
        />
      )}

      <Icon
        size={19}
        className={`shrink-0 transition-colors ${
          active ? 'text-blue-400' : 'text-slate-400 group-hover:text-white'
        }`}
      />

      <span
        className={`overflow-hidden whitespace-nowrap transition-all duration-300 ${
          expanded ? 'opacity-100 max-w-[160px]' : 'opacity-0 max-w-0 hidden'
        }`}
      >
        {item.label}
      </span>

      {!expanded && (
        <span className="pointer-events-none absolute left-full ml-3 px-2.5 py-1.5 rounded-lg bg-[#202531] text-slate-100 text-xs font-medium whitespace-nowrap border border-white/10 shadow-xl opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 z-50">
          {item.label}
        </span>
      )}
    </Link>
  );
}
