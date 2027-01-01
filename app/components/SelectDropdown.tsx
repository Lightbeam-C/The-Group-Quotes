'use client';

import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';

interface SelectDropdownProps {
  options: (string | number)[];
  value: string | number;
  onChange: (value: string) => void;
  placeholder: string;
  accent?: 'blue' | 'yellow' | 'neutral';
  size?: 'md' | 'sm';
  icon?: React.ReactNode;
  className?: string;
}

export default function SelectDropdown({
  options,
  value,
  onChange,
  placeholder,
  accent = 'blue',
  size = 'md',
  icon,
  className = '',
}: SelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const hasValue = value !== '' && value !== undefined && value !== null;

  const triggerStyles =
    accent === 'blue'
      ? hasValue
        ? 'bg-blue-500/20 border-blue-400/45 text-blue-100 hover:bg-blue-500/28 hover:border-blue-400/65'
        : 'bg-[#202531] border-[#3A4358] text-slate-300 hover:border-blue-400/50 hover:text-white'
      : accent === 'yellow'
        ? hasValue
          ? 'bg-yellow-400/15 border-yellow-400/40 text-yellow-200 hover:bg-yellow-400/22 hover:border-yellow-400/60'
          : 'bg-[#202531] border-[#3A4358] text-slate-300 hover:border-yellow-400/50 hover:text-white'
        : 'bg-[#202531] border-[#3A4358] text-slate-200 hover:border-slate-400/60 hover:text-white';

  const activeItemStyles =
    accent === 'blue'
      ? 'bg-blue-500/20 text-blue-200 font-medium'
      : accent === 'yellow'
        ? 'bg-yellow-400/15 text-yellow-200 font-medium'
        : 'bg-white/10 text-white font-medium';

  const checkColor =
    accent === 'blue'
      ? 'text-blue-400'
      : accent === 'yellow'
        ? 'text-yellow-400'
        : 'text-slate-200';

  const paddingStyles = size === 'sm' ? 'px-3 py-2 text-xs sm:text-sm' : 'px-3.5 py-2.5 text-sm';

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border transition-all duration-150 active:scale-[0.985] focus:outline-none focus:ring-2 ${
          accent === 'blue'
            ? 'focus:ring-blue-500/40'
            : accent === 'yellow'
              ? 'focus:ring-yellow-400/35'
              : 'focus:ring-slate-400/35'
        } cursor-pointer ${paddingStyles} ${triggerStyles}`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {icon && <span className="shrink-0 opacity-80">{icon}</span>}
          <span className="truncate font-medium">
            {hasValue ? String(value) : placeholder}
          </span>
        </span>
        <ChevronDown
          size={16}
          className={`shrink-0 opacity-75 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="animate-dropdown-in absolute left-0 right-0 top-full mt-1.5 z-40 rounded-xl bg-[#13172B] border border-[#3A4358]/90 shadow-[0_16px_40px_rgba(0,0,0,0.6)] overflow-hidden"
        >
          <div className="max-h-56 overflow-y-auto py-1">
            {options.map((option) => {
              const optionStr = String(option);
              const isSelected = String(value) === optionStr;
              return (
                <button
                  key={optionStr}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(optionStr);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2 text-sm text-left transition-colors cursor-pointer ${
                    isSelected
                      ? activeItemStyles
                      : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <span className="truncate">{optionStr}</span>
                  {isSelected && <Check size={14} className={`shrink-0 ${checkColor}`} />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
