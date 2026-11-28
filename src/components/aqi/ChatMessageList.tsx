import type { RefObject } from 'react';
import { Check, Copy, RefreshCw, RotateCcw, Sparkles } from 'lucide-react';
import type { ChatSession } from '../../services/geminiChatService';
import { FormattedMarkdown } from './aiChatHelpers';

interface ChatMessageListProps {
  firstName: string;
  quickPrompts: string[];
  activeChat: ChatSession | null;
  isSending: boolean;
  streamingText: string;
  copiedMsgId: string | null;
  feedEndRef: RefObject<HTMLDivElement | null>;
  onSendQuestion: (prompt: string) => void;
  onRetryMessage: (
    precedingMessages: ChatSession['messages'],
    prompt: string
  ) => void;
  onCopyMessage: (msgId: string, text: string) => void;
  onRegenerateReply: (index: number) => void;
}

/** Renders the empty-state quick prompts or the active chat message stream. */
export function ChatMessageList({
  firstName,
  quickPrompts,
  activeChat,
  isSending,
  streamingText,
  copiedMsgId,
  feedEndRef,
  onSendQuestion,
  onRetryMessage,
  onCopyMessage,
  onRegenerateReply,
}: ChatMessageListProps) {
  const showEmpty = (activeChat?.messages.length ?? 0) === 0 && !isSending;

  if (showEmpty) {
    return (
      <div className="flex min-h-[360px] flex-col items-center justify-center text-center">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-[#D3E3FD] text-[#0B57D0]">
          <Sparkles className="h-5 w-5" />
        </div>
        <h3 className="text-2xl font-medium tracking-[-0.01em] text-[#1F1F1F]">
          Hi {firstName}, how can I help with today&apos;s air?
        </h3>
        <p className="mt-1.5 max-w-md text-sm text-[#444746]">
          Ask about commuting, outdoor plans, work, or food tailored to your
          profile and live AQI.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => onSendQuestion(prompt)}
              className="rounded-full border border-[#E3E3E3] bg-[#F8FAFD] px-4 py-2 text-xs font-medium text-[#1F1F1F] transition-colors hover:border-[#0B57D0] hover:bg-[#D3E3FD] hover:text-[#041E49] cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      role="log"
      aria-live="polite"
      aria-busy={isSending}
      aria-label="Conversation with Urban Air Assistant"
      className="space-y-6"
    >
      {activeChat?.messages.map((msg, index) => {
        if (msg.role === 'user') {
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
                    onRetryMessage(preceding, msg.retryPrompt!);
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
          <div key={msg.id} className="group flex items-start gap-3.5">
            <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#D3E3FD] text-[#0B57D0]">
              <Sparkles className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <FormattedMarkdown content={msg.text} />

              <div className="mt-2 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                <button
                  type="button"
                  onClick={() => onCopyMessage(msg.id, msg.text)}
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
                  onClick={() => onRegenerateReply(index)}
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
  );
}
