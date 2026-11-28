import {
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BRIEF_LANGUAGE_OPTIONS,
  type BriefLanguage,
} from '../../services/routineAiService';
import { Button } from '../ui/Button';
import { renderWhatsAppPreview } from './routineViewHelpers';

interface CommunitySmogBriefSectionProps {
  briefLanguage: BriefLanguage;
  onSelectLanguage: (lang: BriefLanguage) => void;
  isGeneratingBrief: boolean;
  onGenerateBrief: () => void;
  briefStale: boolean;
  briefError: string | null;
  briefText: string | null;
  copiedBrief: boolean;
  onCopyBrief: () => void;
  isSpeaking: boolean;
  onToggleListen: () => void;
  voiceWarning: string | null;
}

/** Multilingual WhatsApp-ready Family & RWA Smog Brief generator with speech playback. */
export function CommunitySmogBriefSection({
  briefLanguage,
  onSelectLanguage,
  isGeneratingBrief,
  onGenerateBrief,
  briefStale,
  briefError,
  briefText,
  copiedBrief,
  onCopyBrief,
  isSpeaking,
  onToggleListen,
  voiceWarning,
}: CommunitySmogBriefSectionProps) {
  return (
    <section className="rounded-3xl border border-[#E3E3E3] bg-white p-6 sm:p-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D3E3FD] text-[#0B57D0]">
            <MessageCircle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-medium text-[#1F1F1F]">
              Family &amp; Community Smog Brief
            </h2>
            <p className="text-xs text-[#444746]">
              Generate a multilingual WhatsApp-ready advisory or listen aloud
            </p>
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Brief language"
          className="flex flex-wrap gap-1.5"
        >
          {BRIEF_LANGUAGE_OPTIONS.map((lang) => {
            const active = briefLanguage === lang.id;
            return (
              <button
                key={lang.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectLanguage(lang.id)}
                className={[
                  'rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  active
                    ? 'border-[#0B57D0] bg-[#D3E3FD] text-[#041E49]'
                    : 'border-[#E3E3E3] bg-white text-[#444746] hover:bg-[#F0F4F9]',
                ].join(' ')}
              >
                {lang.label}
              </button>
            );
          })}
        </div>

        <Button
          variant="primary"
          onClick={onGenerateBrief}
          disabled={isGeneratingBrief}
          className="px-4 py-2 text-xs"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {isGeneratingBrief ? 'Generating...' : 'Generate Family / RWA Brief'}
        </Button>
      </div>

      {briefStale && briefText && (
        <p className="mt-3 text-xs text-[#B06000]">
          City or language changed — click &quot;Generate Family / RWA
          Brief&quot; to update.
        </p>
      )}

      {briefError && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#444746]">
          <span>{briefError}</span>
          <button
            type="button"
            onClick={onGenerateBrief}
            className="inline-flex items-center gap-1 font-medium text-[#0B57D0] hover:underline cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            Retry
          </button>
        </div>
      )}

      {briefText && (
        <div className="mt-5 space-y-3">
          <div className="rounded-2xl border border-[#E3E3E3] bg-[#F8FAFD] p-4 text-sm leading-relaxed text-[#1F1F1F] whitespace-pre-wrap">
            {renderWhatsAppPreview(briefText)}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outlined"
              onClick={onCopyBrief}
              className="px-4 py-2 text-xs"
            >
              {copiedBrief ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#137333]" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy for WhatsApp
                </>
              )}
            </Button>

            <a
              href={`https://wa.me/?text=${encodeURIComponent(briefText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0B57D0] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#0842A0]"
            >
              Share on WhatsApp
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <Button
              variant="outlined"
              onClick={onToggleListen}
              className="px-4 py-2 text-xs"
            >
              {isSpeaking ? (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-[#B3261E]" />
                  Stop
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" />
                  Listen
                </>
              )}
            </Button>
          </div>

          {voiceWarning && (
            <p className="text-xs text-[#B06000]">{voiceWarning}</p>
          )}
        </div>
      )}
    </section>
  );
}
