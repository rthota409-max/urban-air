import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowUp, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { NONE_HEALTH_OPTION } from '../../constants/onboardingOptions';
import {
  clearStoredChatHistory,
  getStoredChatHistory,
  saveChatHistory,
  sendUrbanAirChatMessage,
  type ChatMessage,
} from '../../services/geminiChatService';
import type { AqiStandard, BestOutdoorWindow, WaqiData } from '../../types/aqi';
import type { MedicalFacility } from '../../types/hospital';
import type { UserProfile } from '../../types/profile';
import { Button } from '../ui/Button';

interface AiChatCardProps {
  aqiData: WaqiData;
  profile: UserProfile;
  aqiStandard: AqiStandard;
  bestWindow: BestOutdoorWindow | null;
  nearestHospital: MedicalFacility | null;
}

function renderInlineBold(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#1F1F1F]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedMarkdown({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const blocks: Array<
    | { type: 'paragraph'; text: string }
    | { type: 'list'; items: string[] }
  > = [];

  let currentList: string[] = [];

  const flushList = () => {
    if (currentList.length > 0) {
      blocks.push({ type: 'list', items: currentList });
      currentList = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      currentList.push(bulletMatch[1]);
    } else {
      flushList();
      blocks.push({ type: 'paragraph', text: line });
    }
  }
  flushList();

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-[#1F1F1F]">
      {blocks.map((block, idx) =>
        block.type === 'list' ? (
          <ul key={idx} className="list-disc space-y-1.5 pl-5">
            {block.items.map((item, itemIdx) => (
              <li key={itemIdx}>{renderInlineBold(item)}</li>
            ))}
          </ul>
        ) : (
          <p key={idx}>{renderInlineBold(block.text)}</p>
        )
      )}
    </div>
  );
}

function buildDynamicQuickPrompts(profile: UserProfile): string[] {
  const prompts: string[] = [];

  if (profile.profession === 'Student') {
    prompts.push(
      profile.outdoorSports === 'Yes'
        ? 'Is it safe for my commute and outdoor sports today?'
        : 'Is it safe for my campus commute today?'
    );
  } else if (profile.maritalStatus === 'Married' && profile.hasChildren === 'Yes') {
    prompts.push('Is it safe for my kids to play outside?');
  } else if (profile.profession === 'Athlete / Regular Outdoor Exerciser') {
    prompts.push('Is it safe for my outdoor workout today?');
  } else {
    prompts.push('Should I commute or go outside today?');
  }

  const hasHealthCondition =
    profile.healthSensitivities.length > 0 &&
    !profile.healthSensitivities.includes(NONE_HEALTH_OPTION);

  if (hasHealthCondition) {
    prompts.push('Do I need a mask or inhaler precautions today?');
  } else {
    prompts.push('Any precautions for my daily routine?');
  }

  prompts.push("What food or drinks help with today's air?");
  return prompts.slice(0, 3);
}

export function AiChatCard({
  aqiData,
  profile,
  aqiStandard,
  bestWindow,
  nearestHospital,
}: AiChatCardProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    getStoredChatHistory()
  );
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [failedPrompt, setFailedPrompt] = useState<{
    text: string;
    historySnapshot: ChatMessage[];
  } | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const firstName = profile.fullName.trim().split(/\s+/)[0] || profile.fullName;
  const quickPrompts = useMemo(() => buildDynamicQuickPrompts(profile), [profile]);

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop =
        scrollContainerRef.current.scrollHeight;
    }
  }, [messages, isSending, failedPrompt]);

  const executeChatRequest = async (
    historyForRequest: ChatMessage[],
    promptText: string,
    messagesToDisplayWithUser: ChatMessage[]
  ) => {
    setFailedPrompt(null);
    setIsSending(true);

    try {
      const replyText = await sendUrbanAirChatMessage(
        historyForRequest,
        promptText,
        aqiData,
        profile,
        aqiStandard,
        bestWindow,
        nearestHospital
      );

      const modelMsg: ChatMessage = {
        id: `m-${Date.now()}`,
        role: 'model',
        text: replyText,
        timestamp: new Date().toISOString(),
      };

      const updatedWithReply = [...messagesToDisplayWithUser, modelMsg];
      setMessages(updatedWithReply);
      saveChatHistory(updatedWithReply);
    } catch {
      setFailedPrompt({
        text: promptText,
        historySnapshot: historyForRequest,
      });
    } finally {
      setIsSending(false);
    }
  };

  const sendQuestion = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;

    const historyBeforeSend = [...messages];
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toISOString(),
    };

    const updatedWithUser = [...historyBeforeSend, userMsg];
    setMessages(updatedWithUser);
    saveChatHistory(updatedWithUser);
    setInput('');

    await executeChatRequest(historyBeforeSend, trimmed, updatedWithUser);
  };

  const handleRetry = () => {
    if (!failedPrompt || isSending) return;
    void executeChatRequest(
      failedPrompt.historySnapshot,
      failedPrompt.text,
      messages
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const handleClear = () => {
    if (isSending) return;
    setMessages([]);
    setFailedPrompt(null);
    clearStoredChatHistory();
  };

  return (
    <section
      id="section-assistant"
      className="relative flex min-h-[540px] flex-col justify-between overflow-hidden rounded-[28px] border border-[#E3E3E3] bg-white p-6 sm:p-8"
    >
      {/* Subtle Gemini-inspired ambient aura while thinking */}
      {isSending && (
        <div
          aria-hidden="true"
          className="ua-gemini-aura pointer-events-none absolute inset-0 z-0"
        />
      )}

      {/* Header */}
      <div className="relative z-10 flex flex-col justify-between gap-3 border-b border-[#E3E3E3] pb-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D3E3FD] text-[#0B57D0]">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-medium text-[#1F1F1F]">
                Ask Urban Air
              </h2>
              <span className="rounded-full bg-[#F0F4F9] px-2.5 py-0.5 text-[11px] font-medium text-[#444746]">
                Not medical advice
              </span>
            </div>
            <p className="text-xs text-[#444746]">
              Personalized for {firstName} · Live AQI {aqiData.aqi}
            </p>
          </div>
        </div>

        {messages.length > 0 && (
          <Button
            variant="ghost"
            onClick={handleClear}
            disabled={isSending}
            className="self-start px-3 py-1.5 text-xs text-[#444746] sm:self-auto"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear chat
          </Button>
        )}
      </div>

      {/* Chat Body */}
      <div
        ref={scrollContainerRef}
        className="relative z-10 my-5 flex-1 space-y-4 overflow-y-auto pr-1 max-h-[380px]"
      >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col justify-center py-6">
            <p className="text-xl font-medium tracking-[-0.01em] text-[#1F1F1F]">
              Hi {firstName}, how can I help today?
            </p>
            <p className="mt-1 text-sm text-[#444746]">
              Ask about commuting, outdoor plans, daily work, or food based on today&apos;s air quality.
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendQuestion(prompt)}
                  className="flex items-center gap-3 self-start rounded-2xl border border-[#E3E3E3] bg-[#F8FAFD] px-4 py-3 text-left text-sm font-medium text-[#1F1F1F] transition-all duration-150 hover:border-[#0B57D0] hover:bg-[#D3E3FD] hover:text-[#041E49] cursor-pointer"
                >
                  <Sparkles className="h-4 w-4 shrink-0 text-[#0B57D0]" />
                  <span>{prompt}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`animate-reveal flex ${
                    isUser ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div
                    className={[
                      'max-w-[85%] rounded-2xl px-4 py-3',
                      isUser
                        ? 'bg-[#D3E3FD] text-sm leading-relaxed text-[#041E49]'
                        : 'border border-[#E3E3E3] bg-[#F8FAFD] text-[#1F1F1F]',
                    ].join(' ')}
                  >
                    {isUser ? (
                      <span className="whitespace-pre-wrap">{msg.text}</span>
                    ) : (
                      <FormattedMarkdown content={msg.text} />
                    )}
                  </div>
                </div>
              );
            })}

            {isSending && (
              <div className="animate-reveal flex justify-start">
                <div className="inline-flex items-center gap-1.5 rounded-2xl border border-[#E3E3E3] bg-[#F8FAFD] px-4 py-3">
                  <span className="ua-dot-1 h-2 w-2 rounded-full bg-[#0B57D0]" />
                  <span className="ua-dot-2 h-2 w-2 rounded-full bg-[#0B57D0]" />
                  <span className="ua-dot-3 h-2 w-2 rounded-full bg-[#0B57D0]" />
                </div>
              </div>
            )}

            {failedPrompt && !isSending && (
              <div className="animate-reveal flex justify-start">
                <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#E3E3E3] bg-[#FCE8E6]/40 px-4 py-2.5 text-xs text-[#B3261E]">
                  <span>Urban Air Assistant is busy right now.</span>
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="inline-flex items-center gap-1 rounded-full bg-[#0B57D0] px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-[#0842A0] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Retry
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Floating Pill Composer */}
      <form
        onSubmit={handleSubmit}
        className="relative z-10 flex items-center gap-2 rounded-full border border-[#E3E3E3] bg-[#F8FAFD] p-1.5 transition-colors focus-within:border-[#0B57D0] focus-within:bg-white"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Urban Air about travel, work, routine, or food..."
          aria-label="Ask Urban Air"
          disabled={isSending}
          className="flex-1 bg-transparent px-4 py-2 text-sm text-[#1F1F1F] placeholder:text-[#747775] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!input.trim() || isSending}
          aria-label="Send message"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0B57D0] text-white transition-colors hover:bg-[#0842A0] disabled:bg-[#E3E3E3] disabled:text-[#8E918F] cursor-pointer disabled:cursor-not-allowed"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      </form>
    </section>
  );
}
