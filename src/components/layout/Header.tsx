import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ChevronDown,
  Hospital,
  LayoutDashboard,
  Leaf,
  LocateFixed,
  MapPin,
  MessageSquare,
  Moon,
  Search,
  Sun,
} from 'lucide-react';
import {
  PRESET_CITIES,
  type PresetCityOption,
} from '../../constants/onboardingOptions';
import {
  searchLocationAutocomplete,
  type AutocompleteLocation,
} from '../../services/geoapifyService';
import type { ThemeMode } from '../../types/profile';

export type AppSectionTab =
  'overview' | 'assistant' | 'forecast' | 'routine' | 'hospitals';

interface HeaderProps {
  fullName: string;
  onOpenProfile: () => void;
  activeTab: AppSectionTab;
  onSelectTab: (tab: AppSectionTab) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  activeCityLabel?: string | null;
  activeAqi?: number | '-' | null;
  onSelectCityLocation?: (loc: AutocompleteLocation) => void;
  onSelectPresetCity?: (preset: PresetCityOption) => void;
  onUseGpsLocation?: () => void;
  locationPromptRequest?: { id: number; message: string } | null;
}

const NAV_TABS: ReadonlyArray<{
  id: AppSectionTab;
  label: string;
  Icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
  { id: 'assistant', label: 'Assistant', Icon: MessageSquare },
  { id: 'forecast', label: 'Forecast', Icon: Activity },
  { id: 'routine', label: 'Routine & Impact', Icon: Leaf },
  { id: 'hospitals', label: 'Hospitals', Icon: Hospital },
];

export function Header({
  fullName,
  onOpenProfile,
  activeTab,
  onSelectTab,
  theme,
  onToggleTheme,
  activeCityLabel,
  activeAqi: _activeAqi,
  onSelectCityLocation,
  onSelectPresetCity,
  onUseGpsLocation,
  locationPromptRequest,
}: HeaderProps) {
  const firstName = fullName.trim().split(/\s+/)[0] || 'User';
  const initial = fullName.trim().charAt(0).toUpperCase() || 'U';

  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<AutocompleteLocation[]>([]);
  const [gpsFallbackNotice, setGpsFallbackNotice] = useState<string | null>(
    null
  );
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const locationBtnRef = useRef<HTMLButtonElement | null>(null);
  const cityInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!locationPromptRequest) return;
    setSwitcherOpen(true);
    setGpsFallbackNotice(locationPromptRequest.message);
    window.setTimeout(() => cityInputRef.current?.focus(), 50);
  }, [locationPromptRequest]);

  useEffect(() => {
    if (!switcherOpen) return;
    window.setTimeout(() => cityInputRef.current?.focus(), 0);
    const handleClickOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setSwitcherOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSwitcherOpen(false);
        locationBtnRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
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

  return (
    <header className="sticky top-0 z-30 border-b border-[#E3E3E3] bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
        {/* Left: Wordmark */}
        <div className="flex min-w-0 shrink-0 items-center">
          <button
            type="button"
            onClick={() => onSelectTab('overview')}
            className="shrink-0 whitespace-nowrap text-lg font-medium tracking-[-0.02em] text-[#1F1F1F] sm:text-xl cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0]"
          >
            Urban <span className="font-semibold text-[#0B57D0]">Air</span>
          </button>
        </div>

        {/* Center: Slide Navigation (Desktop & Laptop 1024px+) */}
        <nav
          aria-label="Page sections"
          className="hidden shrink-0 items-center gap-0.5 lg:flex lg:gap-1"
        >
          {NAV_TABS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onSelectTab(id)}
                className={[
                  'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0] lg:px-3',
                  active
                    ? 'bg-[#D3E3FD] text-[#041E49]'
                    : 'text-[#444746] hover:bg-[#F0F4F9] hover:text-[#1F1F1F]',
                ].join(' ')}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {label}
              </button>
            );
          })}
        </nav>

        {/* Right: Location Switcher + Greeting + Profile Avatar */}
        <div className="flex min-w-0 shrink-0 items-center gap-2">
          {onSelectCityLocation && (
            <div className="relative" ref={popoverRef}>
              <button
                ref={locationBtnRef}
                type="button"
                aria-expanded={switcherOpen}
                aria-haspopup="dialog"
                aria-label={`Change location, current ${activeCityLabel || 'Location'}`}
                onClick={() => setSwitcherOpen((o) => !o)}
                className="inline-flex max-w-[125px] items-center gap-1.5 rounded-full border border-[#E3E3E3] bg-[#F8FAFD] px-2.5 py-1.5 text-xs font-medium text-[#1F1F1F] transition-colors hover:bg-[#F0F4F9] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0] lg:max-w-[160px]"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0B57D0]" />
                <span className="truncate">
                  {activeCityLabel || 'Location'}
                </span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#444746]" />
              </button>

              {switcherOpen && (
                <div
                  role="dialog"
                  aria-label="Switch city"
                  className="absolute right-0 mt-2 w-72 rounded-2xl border border-[#E3E3E3] bg-white p-3 shadow-sm"
                >
                  {gpsFallbackNotice && (
                    <p className="mb-2 rounded-xl bg-[#FEF7E0] px-2.5 py-1.5 text-[11px] font-medium text-[#B06000]">
                      {gpsFallbackNotice}
                    </p>
                  )}
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#747775]" />
                    <input
                      ref={cityInputRef}
                      type="text"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        if (gpsFallbackNotice) setGpsFallbackNotice(null);
                      }}
                      placeholder="Type city name or PIN code..."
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
                      My Live Location (GPS)
                    </button>
                  )}

                  {onSelectPresetCity && results.length === 0 && (
                    <div className="mt-2 border-t border-[#E3E3E3] pt-2">
                      <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#444746]">
                        Quick Presets
                      </p>
                      <ul className="space-y-0.5">
                        {PRESET_CITIES.map((preset) => (
                          <li key={preset.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setSwitcherOpen(false);
                                setQuery('');
                                onSelectPresetCity(preset);
                              }}
                              className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs text-[#1F1F1F] hover:bg-[#F0F4F9] cursor-pointer"
                            >
                              <span>{preset.label}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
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

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
            }
            title={
              theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
            }
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E3E3E3] bg-[#F8FAFD] text-[#444746] transition-colors hover:bg-[#F0F4F9] hover:text-[#1F1F1F] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0]"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#A8C7FA]" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <span className="hidden text-xs font-medium text-[#444746] xl:inline">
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

      {/* Mobile & Tablet Slide Bar */}
      <nav
        aria-label="Mobile sections"
        className="flex items-center gap-1 overflow-x-auto border-t border-[#E3E3E3] bg-white px-2 py-1.5 lg:hidden"
      >
        {NAV_TABS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              className={[
                'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                active
                  ? 'bg-[#D3E3FD] text-[#041E49]'
                  : 'text-[#444746] hover:bg-[#F0F4F9]',
              ].join(' ')}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
