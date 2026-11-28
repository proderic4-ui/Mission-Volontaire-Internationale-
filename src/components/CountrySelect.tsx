import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { WORLD_COUNTRIES_FR, normalizeCountrySearch } from '../lib/countries';

interface CountrySelectProps {
  id: string;
  value: string;
  onChange: (country: string) => void;
  variant?: 'stone' | 'white';
  required?: boolean;
}

export function CountrySelect({
  id,
  value,
  onChange,
  variant = 'stone',
  required = true,
}: CountrySelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 10);

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
        setSearch('');
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setSearch('');
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const filteredCountries = useMemo(() => {
    const q = normalizeCountrySearch(search);
    if (!q) return WORLD_COUNTRIES_FR;
    return WORLD_COUNTRIES_FR.filter((country) =>
      normalizeCountrySearch(country).includes(q)
    );
  }, [search]);

  const baseBgClass =
    variant === 'white'
      ? 'bg-white'
      : 'bg-stone-50 focus:bg-white';

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full min-h-[44px] px-3.5 py-2.5 ${baseBgClass} border border-stone-300 rounded-lg text-sm text-left flex items-center justify-between gap-2 focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 transition-colors`}
      >
        <span className={value ? 'text-stone-900 truncate' : 'text-stone-400 truncate'}>
          {value || 'Choisir un pays'}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-stone-500 shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Hidden input to participate in native required form validation */}
      {required && (
        <input
          type="text"
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value}
          onChange={() => {}}
          className="sr-only"
        />
      )}

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 bg-white border border-stone-200 rounded-xl shadow-lg z-40 overflow-hidden">
          <div className="p-2 border-b border-stone-200 bg-stone-50">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filteredCountries.length > 0) {
                    e.preventDefault();
                    onChange(filteredCountries[0]);
                    setOpen(false);
                    setSearch('');
                  }
                }}
                placeholder="Rechercher un pays..."
                aria-label="Rechercher un pays"
                className="w-full pl-8 pr-3 py-2 bg-white border border-stone-300 rounded-lg text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-emerald-700"
              />
            </div>
          </div>

          <ul
            role="listbox"
            aria-labelledby={id}
            className="max-h-56 overflow-y-auto py-1 divide-y divide-stone-100/60"
          >
            {filteredCountries.length === 0 ? (
              <li className="px-3.5 py-3 text-xs text-stone-500 text-center">
                Aucun pays trouvé
              </li>
            ) : (
              filteredCountries.map((country) => {
                const selected = country === value;
                return (
                  <li key={country}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        onChange(country);
                        setOpen(false);
                        setSearch('');
                      }}
                      className={`w-full px-3.5 py-2 text-left text-sm flex items-center justify-between gap-2 transition-colors ${
                        selected
                          ? 'bg-emerald-50 text-emerald-900 font-semibold'
                          : 'text-stone-800 hover:bg-stone-50'
                      }`}
                    >
                      <span>{country}</span>
                      {selected && <Check className="w-4 h-4 text-emerald-700 shrink-0" />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
