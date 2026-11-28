import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import {
  ArrowUp,
  Check,
  Copy,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { NONE_HEALTH_OPTION } from '../../constants/onboardingOptions';
import {
  chatRepository,
  createNewChatSession,
  generateChatTitle,
  streamUrbanAirChatMessage,
  type ChatMessage,
  type ChatSession,
} from '../../services/geminiChatService';
import type { AqiStandard, BestOutdoorWindow, WaqiData } from '../../types/aqi';
import type { MedicalFacility } from '../../types/hospital';
import type { UserProfile } from '../../types/profile';
import { getDisplayAqi } from '../../utils/aqiAdvisory';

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
    <div className="space-y-3 text-[15px] leading-relaxed text-[#1F1F1F]">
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
    prompts.push('Is it safe for my kids to play outside today?');
  } else if (profile.profession === 'Athlete / Regular Outdoor Exerciser') {
    prompts.push('Is it safe for an outdoor workout today?');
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
  prompts.push('When is the cleanest time to open windows?');
  return prompts;
}

export function AiChatCard({
  aqiData,
  profile,
  aqiStandard,
  bestWindow,
  nearestHospital,
}: AiChatCardProps) {
  const [chats, setChats] = useState<ChatSession[]>(() => {
    const saved = chatRepository.getChats();
    if (saved.length > 0) return saved;
    const initial = createNewChatSession();
    chatRepository.saveChats([initial]);
    chatRepository.setActiveChatId(initial.id);
    return [initial];
  });

  const [activeChatId, setActiveChatId] = useState<string>(() => {
    const savedId = chatRepository.getActiveChatId();
    const savedChats = chatRepository.getChats();
    if (savedId && savedChats.some((c) => c.id === savedId)) {
      return savedId;
    }
    return savedChats[0]?.id ?? chats[0].id;
  });

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [showProfilePopover, setShowProfilePopover] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [failedPrompt, setFailedPrompt] = useState<{
    chatId: string;
    text: string;
    historySnapshot: ChatMessage[];
  } | null>(null);

  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeChatId) ?? chats[0],
    [chats, activeChatId]
  );

  const sortedChats = useMemo(
    () =>
      [...chats].sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      ),
    [chats]
  );

  const firstName = profile.fullName.trim().split(/\s+/)[0] || profile.fullName;
  const displayAqi = getDisplayAqi(aqiData.aqi, aqiStandard);
  const quickPrompts = useMemo(() => buildDynamicQuickPrompts(profile), [profile]);

  useEffect(() => {
    chatRepository.saveChats(chats);
  }, [chats]);

  useEffect(() => {
    chatRepository.setActiveChatId(activeChatId);
  }, [activeChatId]);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeChat?.messages.length, streamingText, isSending, failedPrompt]);

  useEffect(() => {
    if (!showProfilePopover) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setShowProfilePopover(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showProfilePopover]);

  const adjustTextareaHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  };

  const handleNewChat = () => {
    if (isSending) return;
    // Reuse current empty chat if already on an empty chat
    if (activeChat && activeChat.messages.length === 0) {
      setMobileDrawerOpen(false);
      textareaRef.current?.focus();
      return;
    }
    const created = createNewChatSession();
    setChats((prev) => [created, ...prev]);
    setActiveChatId(created.id);
    setFailedPrompt(null);
    setMobileDrawerOpen(false);
    textareaRef.current?.focus();
  };

  const handleSelectChat = (chatId: string) => {
    if (isSending) return;
    setActiveChatId(chatId);
    setFailedPrompt(null);
    setMobileDrawerOpen(false);
  };

  const handleDeleteChat = (chatId: string) => {
    if (isSending) return;
    setChats((prev) => {
      const remaining = prev.filter((c) => c.id !== chatId);
      if (remaining.length === 0) {
        const fresh = createNewChatSession();
        setActiveChatId(fresh.id);
        return [fresh];
      }
      if (chatId === activeChatId) {
        setActiveChatId(remaining[0].id);
      }
      return remaining;
    });
    if (failedPrompt?.chatId === chatId) {
      setFailedPrompt(null);
    }
  };

  const executeChatRequest = async (
    targetChatId: string,
    historyForRequest: ChatMessage[],
    promptText: string
  ) => {
    setFailedPrompt(null);
    setStreamingText('');
    setIsSending(true);

    try {
      const replyText = await streamUrbanAirChatMessage(
        historyForRequest.filter((m) => m.status !== 'error'),
        promptText,
        aqiData,
        profile,
        aqiStandard,
        bestWindow,
        nearestHospital,
        (partial) => setStreamingText(partial)
      );

      if (!replyText.trim()) {
        throw new Error('Empty response');
      }

      const modelMsg: ChatMessage = {
        id: `m-${Date.now()}`,
        role: 'model',
        text: replyText,
        timestamp: new Date().toISOString(),
        status: 'ok',
      };

      setChats((prev) =>
        prev.map((chat) =>
          chat.id === targetChatId
            ? {
                ...chat,
                updatedAt: modelMsg.timestamp,
                messages: [
                  ...chat.messages.filter((m) => m.status !== 'error'),
                  modelMsg,
                ],
              }
            : chat
        )
      );
    } catch {
      const errorMsg: ChatMessage = {
        id: `m-err-${Date.now()}`,
        role: 'model',
        text: 'Urban Air Assistant is busy right now.',
        timestamp: new Date().toISOString(),
        status: 'error',
        retryPrompt: promptText,
      };
      setChats((prev) =>
        prev.map((chat) =>
          chat.id === targetChatId
            ? {
                ...chat,
                updatedAt: errorMsg.timestamp,
                messages: [
                  ...chat.messages.filter((m) => m.status !== 'error'),
                  errorMsg,
                ],
              }
            : chat
        )
      );
      setFailedPrompt({
        chatId: targetChatId,
        text: promptText,
        historySnapshot: historyForRequest,
      });
    } finally {
      setStreamingText('');
      setIsSending(false);
    }
  };

  const sendQuestion = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending || !activeChat) return;

    const targetChatId = activeChat.id;
    const historyBeforeSend = [...activeChat.messages];
    const now = new Date().toISOString();

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: now,
    };

    setChats((prev) =>
      prev.map((chat) => {
        if (chat.id !== targetChatId) return chat;
        const isFirst = chat.messages.length === 0;
        return {
          ...chat,
          title: isFirst ? generateChatTitle(trimmed) : chat.title,
          updatedAt: now,
          messages: [...chat.messages, userMsg],
        };
      })
    );

    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    await executeChatRequest(targetChatId, historyBeforeSend, trimmed);
  };

  const handleRegenerateReply = async (modelMsgIndex: number) => {
    if (!activeChat || isSending) return;
    const msgs = activeChat.messages;
    const precedingUser = msgs[modelMsgIndex - 1];
    if (!precedingUser || precedingUser.role !== 'user') return;

    const historyBeforeUser = msgs.slice(0, modelMsgIndex - 1);
    const truncated = msgs.slice(0, modelMsgIndex);

    setChats((prev) =>
      prev.map((chat) =>
        chat.id === activeChat.id ? { ...chat, messages: truncated } : chat
      )
    );

    await executeChatRequest(
      activeChat.id,
      historyBeforeUser,
      precedingUser.text
    );
  };

  const handleCopy = async (msgId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(msgId);
      window.setTimeout(() => setCopiedMsgId(null), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendQuestion(input);
    }
  };

  const sidebarContent = (
    <div className="flex h-full w-[260px] flex-col bg-[#1E1F20] p-3 text-[#E3E3E3]">
      {/* Sidebar Top Row */}
      <div className="flex items-center justify-between gap-2 pb-3">
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            setMobileDrawerOpen(false);
          }}
          aria-label="Collapse chat sidebar"
          className="rounded-full p-2 text-[#C4C7C5] transition-colors hover:bg-[#282A2C] hover:text-white cursor-pointer"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={handleNewChat}
          disabled={isSending}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#282A2C] px-4 py-2 text-xs font-medium text-[#E3E3E3] transition-colors hover:bg-[#333537] cursor-pointer disabled:opacity-60"
        >
          <Plus className="h-4 w-4 text-[#A8C7FA]" />
          New chat
        </button>
      </div>

      {/* Recent Chats */}
      <div className="mt-2 flex-1 overflow-y-auto">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-[#9AA0A6]">
          Recent
        </p>
        <ul className="space-y-1">
          {sortedChats.map((chat) => {
            const isActive = chat.id === activeChat?.id;
            return (
              <li key={chat.id} className="group relative flex items-center">
                <button
                  type="button"
                  onClick={() => handleSelectChat(chat.id)}
                  className={[
                    'flex w-full items-center gap-2.5 rounded-full px-3 py-2 pr-8 text-left text-xs transition-colors cursor-pointer',
                    isActive
                      ? 'bg-[#004A77] font-medium text-[#C2E7FF]'
                      : 'text-[#E3E3E3] hover:bg-[#282A2C]',
                  ].join(' ')}
                >
                  <MessageSquare
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isActive ? 'text-[#C2E7FF]' : 'text-[#9AA0A6]'
                    }`}
                  />
                  <span className="truncate">{chat.title}</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteChat(chat.id);
                  }}
                  aria-label={`Delete chat ${chat.title}`}
                  className="absolute right-1.5 rounded-full p-1.5 text-[#9AA0A6] opacity-0 transition-opacity hover:bg-[#333537] hover:text-[#F2B8B5] group-hover:opacity-100 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );

  return (
    <section
      id="section-assistant"
      className={[
        'ua-edge-glow-ring relative flex h-[calc(100vh-140px)] min-h-[560px] w-full overflow-hidden rounded-3xl border border-[#E3E3E3] bg-white md:h-[calc(100vh-112px)]',
        isSending ? 'ua-edge-glow-active' : '',
      ].join(' ')}
    >
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={[
          'hidden shrink-0 border-[#E3E3E3] transition-all duration-200 md:flex',
          sidebarOpen ? 'w-[260px] border-r' : 'w-0 overflow-hidden border-r-0',
        ].join(' ')}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-[#1F1F1F]/30 md:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileDrawerOpen(false);
          }}
        >
          <div className="h-full shadow-md">{sidebarContent}</div>
        </div>
      )}

      {/* Main Chat Canvas */}
      <div className="ua-gemini-canvas ua-edge-glow-inner flex min-w-0 flex-1 flex-col">
        {/* Minimal Top Header inside chat */}
        <div className="flex items-center justify-between gap-2 border-b border-[#E3E3E3] px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            {(!sidebarOpen || true) && (
              <button
                type="button"
                onClick={() => {
                  if (window.innerWidth < 768) {
                    setMobileDrawerOpen(true);
                  } else {
                    setSidebarOpen((s) => !s);
                  }
                }}
                aria-label="Open chat history"
                className={[
                  'rounded-full p-2 text-[#444746] transition-colors hover:bg-[#F0F4F9] hover:text-[#1F1F1F] cursor-pointer',
                  sidebarOpen ? 'md:hidden' : '',
                ].join(' ')}
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}

            <h2 className="whitespace-nowrap text-base font-medium text-[#1F1F1F]">
              Ask Urban Air
            </h2>

            {/* Clickable Personalization Pill */}
            <div className="relative" ref={popoverRef}>
              <button
                type="button"
                onClick={() => setShowProfilePopover((v) => !v)}
                className="inline-flex max-w-[230px] items-center gap-1.5 truncate rounded-full bg-[#D3E3FD]/65 px-3 py-1 text-xs font-medium text-[#041E49] transition-colors hover:bg-[#D3E3FD] cursor-pointer"
              >
                <span className="truncate">
                  Personalized for {firstName} · AQI {displayAqi}
                </span>
              </button>

              {showProfilePopover && (
                <div className="animate-reveal absolute left-0 top-9 z-30 w-72 rounded-2xl border border-[#E3E3E3] bg-white p-4 shadow-sm">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#444746]">
                    Active Personalization
                  </p>
                  <dl className="space-y-1.5 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#444746]">Routine</dt>
                      <dd className="text-right font-medium text-[#1F1F1F]">
                        {profile.profession}
                      </dd>
                    </div>
                    {profile.commuteMode && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#444746]">Commute</dt>
                        <dd className="text-right font-medium text-[#1F1F1F]">
                          {profile.commuteMode}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#444746]">Health</dt>
                      <dd className="text-right font-medium text-[#1F1F1F]">
                        {profile.healthSensitivities.join(', ')}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#444746]">Location</dt>
                      <dd className="text-right font-medium text-[#1F1F1F]">
                        {profile.location.city || aqiData.city.name}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#444746]">Live AQI</dt>
                      <dd className="text-right font-medium text-[#0B57D0]">
                        {displayAqi} (
                        {aqiStandard === 'india_naqi'
                          ? 'India NAQI'
                          : 'US EPA'}
                        )
                      </dd>
                    </div>
                  </dl>
                </div>
              )}
            </div>
          </div>

          <span className="hidden shrink-0 rounded-full bg-[#F0F4F9] px-2.5 py-0.5 text-[11px] font-medium text-[#444746] sm:inline-flex">
            Not medical advice
          </span>
        </div>

        {/* Clean Message Feed */}
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          <div className="mx-auto w-full max-w-3xl">
            {activeChat && activeChat.messages.length === 0 ? (
              <div className="flex min-h-[340px] flex-col items-center justify-center text-center">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-[#D3E3FD] text-[#0B57D0]">
                  <Sparkles className="h-5 w-5" />
                </div>
                <h3 className="text-2xl font-medium tracking-[-0.01em] text-[#1F1F1F]">
                  Hi {firstName}, how can I help with today&apos;s air?
                </h3>
                <p className="mt-1.5 max-w-md text-sm text-[#444746]">
                  Ask about commuting, outdoor plans, work, or food tailored to your profile and live AQI.
                </p>

                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  {quickPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendQuestion(prompt)}
                      className="rounded-full border border-[#E3E3E3] bg-[#F8FAFD] px-4 py-2 text-xs font-medium text-[#1F1F1F] transition-colors hover:border-[#0B57D0] hover:bg-[#D3E3FD] hover:text-[#041E49] cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {activeChat?.messages.map((msg, index) => {
                  const isUser = msg.role === 'user';
                  if (isUser) {
                    return (
                      <div key={msg.id} className="flex justify-end">
                        <div className="max-w-[80%] rounded-3xl rounded-tr-md bg-[#E8F0FE] px-5 py-3 text-[15px] leading-relaxed text-[#1F1F1F] whitespace-pre-wrap">
                          {msg.text}
                        </div>
                      </div>
                    );
                  }

                  if (msg.status === 'error') {
                    return (
                      <div
                        key={msg.id}
                        className="flex flex-wrap items-center gap-3 pl-10 text-xs text-[#B3261E]"
                      >
                        <span>{msg.text}</span>
                        {msg.retryPrompt && !isSending && (
                          <button
                            type="button"
                            onClick={() => {
                              const preceding = activeChat.messages
                                .slice(0, index - 1)
                                .filter((m) => m.status !== 'error');
                              void executeChatRequest(
                                activeChat.id,
                                preceding,
                                msg.retryPrompt!
                              );
                            }}
                            className="inline-flex items-center gap-1 rounded-full bg-[#0B57D0] px-3 py-1 text-xs font-medium text-white hover:bg-[#0842A0] cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Retry
                          </button>
                        )}
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      className="group flex items-start gap-3.5"
                    >
                      <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#D3E3FD] text-[#0B57D0]">
                        <Sparkles className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <FormattedMarkdown content={msg.text} />

                        {/* Subtle hover actions */}
                        <div className="mt-2 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={() => void handleCopy(msg.id, msg.text)}
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-[#444746] hover:bg-[#F0F4F9] hover:text-[#1F1F1F] cursor-pointer"
                          >
                            {copiedMsgId === msg.id ? (
                              <>
                                <Check className="h-3 w-3 text-[#137333]" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                Copy
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleRegenerateReply(index)}
                            disabled={isSending}
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-[#444746] hover:bg-[#F0F4F9] hover:text-[#1F1F1F] cursor-pointer disabled:opacity-50"
                          >
                            <RefreshCw className="h-3 w-3" />
                            Regenerate
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {isSending && (
                  <div className="flex items-start gap-3.5">
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#D3E3FD] text-[#0B57D0]">
                      <Sparkles className="h-3.5 w-3.5 animate-pulse" />
                    </div>
                    {streamingText ? (
                      <div className="min-w-0 flex-1">
                        <FormattedMarkdown content={streamingText} />
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 py-2">
                        <span className="ua-dot-1 h-2 w-2 rounded-full bg-[#0B57D0]" />
                        <span className="ua-dot-2 h-2 w-2 rounded-full bg-[#0B57D0]" />
                        <span className="ua-dot-3 h-2 w-2 rounded-full bg-[#0B57D0]" />
                      </div>
                    )}
                  </div>
                )}

                <div ref={feedEndRef} />
              </div>
            )}
          </div>
        </div>

        {/* Bottom Floating Pill Input Bar */}
        <div className="mx-auto w-full max-w-3xl px-4 pb-4 pt-2">
          <div className="flex items-end gap-2 rounded-full border border-transparent bg-[#F0F4F9] px-4 py-2 transition-colors focus-within:border-[#0B57D0] focus-within:bg-white">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                adjustTextareaHeight();
              }}
              onKeyDown={handleKeyDown}
              placeholder="Ask Urban Air about travel, work, routine, or health..."
              aria-label="Ask Urban Air"
              disabled={isSending}
              className="max-h-[120px] flex-1 resize-none bg-transparent py-1.5 text-sm text-[#1F1F1F] placeholder:text-[#747775] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void sendQuestion(input)}
              disabled={!input.trim() || isSending}
              aria-label="Send message"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0B57D0] text-white transition-colors hover:bg-[#0842A0] disabled:bg-[#E3E3E3] disabled:text-[#8E918F] cursor-pointer disabled:cursor-not-allowed"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
