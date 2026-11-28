import { Check, Fan, Home, Wind } from 'lucide-react';
import {
  HOME_AUDIT_HACKS,
  type HomeAuditSourceId,
  type SmartVentilationGuide,
} from '../../utils/routineImpact';

interface ZeroCostIaqSectionProps {
  hasPurifier: boolean;
  onTogglePurifier: () => void;
  selectedAuditIds: HomeAuditSourceId[];
  onToggleAuditChip: (id: HomeAuditSourceId) => void;
  selectedHacks: (typeof HOME_AUDIT_HACKS)[number][];
  ventilationGuide: SmartVentilationGuide;
}

/** Renders the Zero-Cost Indoor Air Quality Hacks, DIY MERV-13 alternative, and Smart Ventilation Rule. */
export function ZeroCostIaqSection({
  hasPurifier,
  onTogglePurifier,
  selectedAuditIds,
  onToggleAuditChip,
  selectedHacks,
  ventilationGuide,
}: ZeroCostIaqSectionProps) {
  return (
    <section className="rounded-3xl border border-[#E3E3E3] bg-white p-6 sm:p-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D3E3FD] text-[#0B57D0]">
            <Home className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-medium text-[#1F1F1F]">
              Personalized Indoor Air Quality (IAQ) Hacks
            </h2>
            <p className="text-xs text-[#444746]">
              Select your home emission sources for deterministic, zero-cost
              fixes
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={hasPurifier}
          onClick={onTogglePurifier}
          className={[
            'inline-flex items-center gap-2 self-start rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer sm:self-auto',
            hasPurifier
              ? 'border-[#0B57D0] bg-[#D3E3FD] text-[#041E49]'
              : 'border-[#E3E3E3] bg-[#F8FAFD] text-[#444746] hover:bg-[#F0F4F9]',
          ].join(' ')}
        >
          <Fan className="h-3.5 w-3.5" />
          <span>I have an air purifier</span>
          <span className="font-semibold">{hasPurifier ? 'ON' : 'OFF'}</span>
        </button>
      </div>

      <div
        role="group"
        aria-label="Home emission sources"
        className="mt-5 flex flex-wrap gap-2"
      >
        {HOME_AUDIT_HACKS.map((hack) => {
          const active = selectedAuditIds.includes(hack.id);
          return (
            <button
              key={hack.id}
              type="button"
              aria-pressed={active}
              onClick={() => onToggleAuditChip(hack.id)}
              className={[
                'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer',
                active
                  ? 'border-[#0B57D0] bg-[#D3E3FD] text-[#041E49]'
                  : 'border-[#E3E3E3] bg-white text-[#1F1F1F] hover:bg-[#F8FAFD]',
              ].join(' ')}
            >
              {active && <Check className="h-3.5 w-3.5 text-[#0B57D0]" />}
              {hack.label}
            </button>
          );
        })}
      </div>

      <div className="mt-6 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#444746]">
          ₹0 Immediate Household Fixes
        </h3>
        {selectedHacks.length === 0 ? (
          <p className="rounded-2xl border border-[#E3E3E3] bg-[#F8FAFD] p-4 text-xs text-[#444746]">
            Select one or more indoor sources above to see targeted ₹0 fixes.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {selectedHacks.map((hack) => (
              <div
                key={hack.id}
                className="rounded-2xl border border-[#E3E3E3] bg-[#F8FAFD] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#1F1F1F]">
                    {hack.hackTitle}
                  </span>
                  <span className="rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[11px] font-medium text-[#137333]">
                    {hack.reductionBadge}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#444746]">
                  {hack.hackDetail}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {!hasPurifier && (
        <div className="mt-5 rounded-2xl border border-[#0B57D0]/35 bg-[#D3E3FD]/35 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#041E49]">
              Low-Cost DIY Clean Air Alternative (₹1,500–₹2,000 vs ₹15,000)
            </h3>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#0B57D0]">
              Saves ~₹13,000
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#1F1F1F]">
            Tape a standard <strong>MERV-13 / HEPA replacement filter</strong>{' '}
            (₹700–₹900) onto the intake side of a regular 12-inch box or table
            fan (₹900–₹1,100) using cardboard shrouds and masking tape (mini
            Corsi-Rosenthal setup). It delivers comparable clean air delivery in
            a bedroom at roughly 1/8th the cost of a ₹15,000 commercial
            purifier.
          </p>
        </div>
      )}

      <div
        className={[
          'mt-5 flex items-start gap-3 rounded-2xl border p-4',
          ventilationGuide.isHighPollution
            ? 'border-[#F2B8B5] bg-[#FCE8E6]/60'
            : 'border-[#E3E3E3] bg-[#E6F4EA]/55',
        ].join(' ')}
      >
        <Wind
          className={`mt-0.5 h-4 w-4 shrink-0 ${
            ventilationGuide.isHighPollution
              ? 'text-[#B3261E]'
              : 'text-[#137333]'
          }`}
        />
        <div>
          <p className="text-sm font-semibold text-[#1F1F1F]">
            Smart Ventilation Rule: {ventilationGuide.title}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-[#444746]">
            {ventilationGuide.detail}
          </p>
        </div>
      </div>
    </section>
  );
}
