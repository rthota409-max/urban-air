import { useEffect, useState } from 'react';
import { Check, MapPin, Search } from 'lucide-react';
import { LOCATION_PREFERENCE_OPTIONS } from '../../constants/onboardingOptions';
import {
  searchLocationAutocomplete,
  type AutocompleteLocation,
} from '../../services/geoapifyService';
import type { LocationPreference } from '../../types/profile';

interface StepLocationAccessProps {
  value: LocationPreference | null;
  manualLocation: AutocompleteLocation | null;
  onChange: (value: LocationPreference) => void;
  onSelectManualLocation: (loc: AutocompleteLocation | null) => void;
}

export function StepLocationAccess({
  value,
  manualLocation,
  onChange,
  onSelectManualLocation,
}: StepLocationAccessProps) {
  const [showManualSearch, setShowManualSearch] = useState(
    Boolean(manualLocation)
  );
  const [query, setQuery] = useState(manualLocation?.label ?? '');
  const [suggestions, setSuggestions] = useState<AutocompleteLocation[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    if (!showManualSearch || query.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    if (manualLocation && query === manualLocation.label) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setIsSearching(true);
      searchLocationAutocomplete(query, controller.signal)
        .then(setSuggestions)
        .catch(() => {})
        .finally(() => setIsSearching(false));
    }, 280);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, showManualSearch, manualLocation]);

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#D3E3FD] text-[#0B57D0]">
          <MapPin className="h-5 w-5" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-[22px] font-medium leading-7 tracking-[-0.01em] text-[#1F1F1F]">
            Enable location for local air quality
          </h1>
          <p className="text-sm leading-5 text-[#444746]">
            Choose how Urban Air accesses your location to show accurate
            neighborhood AQI.
          </p>
        </div>
      </div>

      <div
        role="radiogroup"
        aria-label="Location access preference"
        className="space-y-3"
      >
        {LOCATION_PREFERENCE_OPTIONS.map((option) => {
          const selected = value === option.value && !manualLocation;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => {
                onSelectManualLocation(null);
                onChange(option.value);
              }}
              className={[
                'flex w-full items-start gap-3.5 rounded-2xl p-4 text-left transition-all duration-150 cursor-pointer',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0]',
                selected
                  ? 'bg-[#D3E3FD] text-[#041E49] border border-[#0B57D0]'
                  : 'bg-white text-[#1F1F1F] border border-[#E3E3E3] hover:bg-[#F8FAFD] hover:border-[#747775]',
              ].join(' ')}
            >
              <span
                aria-hidden="true"
                className={[
                  'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                  selected ? 'border-[#0B57D0]' : 'border-[#747775]',
                ].join(' ')}
              >
                {selected && (
                  <span className="h-2.5 w-2.5 rounded-full bg-[#0B57D0]" />
                )}
              </span>

              <div className="space-y-0.5">
                <p
                  className={[
                    'text-sm font-medium',
                    selected ? 'text-[#041E49]' : 'text-[#1F1F1F]',
                  ].join(' ')}
                >
                  {option.title}
                </p>
                <p
                  className={[
                    'text-xs leading-relaxed',
                    selected ? 'text-[#041E49]/80' : 'text-[#444746]',
                  ].join(' ')}
                >
                  {option.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Subtle manual city / PIN fallback */}
      <div className="pt-1">
        {!showManualSearch ? (
          <button
            type="button"
            onClick={() => setShowManualSearch(true)}
            className="text-xs font-medium text-[#0B57D0] hover:underline cursor-pointer"
          >
            Or enter city / PIN code manually
          </button>
        ) : (
          <div className="animate-reveal space-y-2 rounded-2xl border border-[#E3E3E3] bg-[#F8FAFD] p-3.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="manual-city-input"
                className="text-xs font-medium text-[#444746]"
              >
                Enter city or PIN code
              </label>
              <button
                type="button"
                onClick={() => {
                  setShowManualSearch(false);
                  setQuery('');
                  setSuggestions([]);
                  onSelectManualLocation(null);
                }}
                className="text-xs text-[#444746] hover:text-[#1F1F1F] cursor-pointer"
              >
                Cancel
              </button>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#747775]" />
              <input
                id="manual-city-input"
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (manualLocation) onSelectManualLocation(null);
                }}
                placeholder="e.g., Mysuru, Bengaluru, 570001"
                className="w-full rounded-xl border border-[#747775] bg-white py-2 pl-9 pr-3 text-sm text-[#1F1F1F] placeholder:text-[#747775] focus:border-[#0B57D0] focus:outline-none focus:ring-2 focus:ring-[#0B57D0]"
              />
            </div>

            {isSearching && (
              <p className="text-xs text-[#444746]">Searching locations...</p>
            )}

            {suggestions.length > 0 && !manualLocation && (
              <ul className="max-h-36 divide-y divide-[#E3E3E3] overflow-y-auto rounded-xl border border-[#E3E3E3] bg-white">
                {suggestions.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setQuery(item.label);
                        setSuggestions([]);
                        onSelectManualLocation(item);
                        if (!value) onChange('while_using');
                      }}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-xs text-[#1F1F1F] hover:bg-[#F0F4F9] cursor-pointer"
                    >
                      <span className="truncate">{item.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {manualLocation && (
              <p className="flex items-center gap-1.5 text-xs font-medium text-[#137333]">
                <Check className="h-3.5 w-3.5" />
                Selected: {manualLocation.city}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
