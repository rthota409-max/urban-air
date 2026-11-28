import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LocateFixed, MapPin, Search } from 'lucide-react';
import {
  searchLocationAutocomplete,
  type AutocompleteLocation,
} from '../../services/geoapifyService';

interface HeaderProps {
  fullName: string;
  onOpenProfile: () => void;
  stickyCity?: string | null;
  stickyAqi?: number | '-' | null;
  showStickyPill?: boolean;
  activeCityLabel?: string | null;
  onSelectCityLocation?: (loc: AutocompleteLocation) => void;
  onUseGpsLocation?: () => void;
}

const NAV_LINKS = [
  { id: 'section-overview', label: 'Overview' },
  { id: 'section-assistant', label: 'Assistant' },
  { id: 'section-forecast', label: 'Forecast' },
  { id: 'section-hospitals', label: 'Hospitals' },
] as const;

export function Header({
  fullName,
  onOpenProfile,
  stickyCity,
  stickyAqi,
  showStickyPill = false,
  activeCityLabel,
  onSelectCityLocation,
  onUseGpsLocation,
}: HeaderProps) {
  const firstName = fullName.trim().split(/\s+/)[0] || 'User';
  const initial = fullName.trim().charAt(0).toUpperCase() || 'U';

  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<AutocompleteLocation[]>([]);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!switcherOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setSwitcherOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [switcherOpen]);

  useEffect(() => {
    if (!switcherOpen || query.trim().length < 2) {
      setResults([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      searchLocationAutocomplete(query, controller.signal)
        .then(setResults)
        .catch(() => {});
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, switcherOpen]);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#E3E3E3] bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Wordmark + Sticky Summary Pill */}
        <div className="flex items-center gap-3">
          <span className="text-xl font-medium tracking-[-0.02em] text-[#1F1F1F]">
            Urban <span className="font-semibold text-[#0B57D0]">Air</span>
          </span>

          {showStickyPill && stickyCity && stickyAqi !== undefined && stickyAqi !== null && (
            <span className="animate-reveal hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#E3E3E3] bg-[#F0F4F9] px-3 py-1 text-xs font-medium text-[#1F1F1F] sm:inline-flex">
              <span className="max-w-[140px] truncate">{stickyCity}</span>
              <span className="text-[#444746]">·</span>
              <span className="whitespace-nowrap font-semibold text-[#0B57D0]">
                {stickyAqi} AQI
              </span>
            </span>
          )}
        </div>

        {/* Center: Jump Navigation (Desktop) */}
        <nav
          aria-label="Page sections"
          className="hidden items-center gap-1 md:flex"
        >
          {NAV_LINKS.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => scrollToSection(link.id)}
              className="rounded-full px-3 py-1.5 text-xs font-medium text-[#444746] transition-colors hover:bg-[#F0F4F9] hover:text-[#1F1F1F] cursor-pointer"
            >
              {link.label}
            </button>
          ))}
        </nav>

        {/* Right: Location Switcher + Greeting + Profile Avatar */}
        <div className="flex items-center gap-2.5">
          {onSelectCityLocation && (
            <div className="relative" ref={popoverRef}>
              <button
                type="button"
                onClick={() => setSwitcherOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E3E3E3] bg-[#F8FAFD] px-3 py-1.5 text-xs font-medium text-[#1F1F1F] transition-colors hover:bg-[#F0F4F9] cursor-pointer"
              >
                <MapPin className="h-3.5 w-3.5 text-[#0B57D0]" />
                <span className="max-w-[90px] truncate sm:max-w-[120px]">
                  {activeCityLabel || 'Location'}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#444746]" />
              </button>

              {switcherOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-[#E3E3E3] bg-white p-3 shadow-sm">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#747775]" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Switch city or PIN code..."
                      className="w-full rounded-xl border border-[#747775] bg-white py-1.5 pl-8 pr-3 text-xs text-[#1F1F1F] placeholder:text-[#747775] focus:border-[#0B57D0] focus:outline-none focus:ring-1 focus:ring-[#0B57D0]"
                    />
                  </div>

                  {onUseGpsLocation && (
                    <button
                      type="button"
                      onClick={() => {
                        setSwitcherOpen(false);
                        setQuery('');
                        onUseGpsLocation();
                      }}
                      className="mt-2 flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[#0B57D0] hover:bg-[#F0F4F9] cursor-pointer"
                    >
                      <LocateFixed className="h-3.5 w-3.5" />
                      Use my current GPS location
                    </button>
                  )}

                  {results.length > 0 && (
                    <ul className="mt-2 max-h-44 divide-y divide-[#E3E3E3] overflow-y-auto rounded-xl border border-[#E3E3E3]">
                      {results.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setSwitcherOpen(false);
                              setQuery('');
                              setResults([]);
                              onSelectCityLocation(item);
                            }}
                            className="w-full px-3 py-2 text-left text-xs text-[#1F1F1F] hover:bg-[#F0F4F9] cursor-pointer"
                          >
                            {item.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}

          <span className="hidden text-xs font-medium text-[#444746] sm:inline">
            Hi, {firstName}
          </span>

          <button
            type="button"
            onClick={onOpenProfile}
            aria-label={`Open profile for ${fullName}`}
            title={fullName}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0B57D0] text-sm font-medium text-white transition-colors duration-150 hover:bg-[#0842A0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0] cursor-pointer"
          >
            {initial}
          </button>
        </div>
      </div>
    </header>
  );
}
