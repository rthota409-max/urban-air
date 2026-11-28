import { MessageSquare, PanelLeftClose, Plus, Trash2 } from 'lucide-react';
import type { ChatSession } from '../../services/geminiChatService';

interface ChatHistorySidebarProps {
  sortedChats: ChatSession[];
  activeChatId?: string;
  isSending: boolean;
  onCollapse: () => void;
  onNewChat: () => void;
  onSelectChat: (chatId: string) => void;
  onDeleteChat: (chatId: string) => void;
}

/** Collapsible dark chat-history sidebar for Ask Urban Air sessions. */
export function ChatHistorySidebar({
  sortedChats,
  activeChatId,
  isSending,
  onCollapse,
  onNewChat,
  onSelectChat,
  onDeleteChat,
}: ChatHistorySidebarProps) {
  return (
    <div className="flex h-full w-[260px] flex-col bg-[#1E1F20] p-3 text-[#E3E3E3]">
      <div className="flex items-center justify-between gap-2 pb-3">
        <button
          type="button"
          onClick={onCollapse}
          aria-label="Collapse chat sidebar"
          className="rounded-full p-2 text-[#C4C7C5] transition-colors hover:bg-[#282A2C] hover:text-white cursor-pointer"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onNewChat}
          disabled={isSending}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#282A2C] px-4 py-2 text-xs font-medium text-[#E3E3E3] transition-colors hover:bg-[#333537] cursor-pointer disabled:opacity-60"
        >
          <Plus className="h-4 w-4 text-[#A8C7FA]" />
          New chat
        </button>
      </div>

      <div className="mt-2 flex-1 overflow-y-auto">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-[#9AA0A6]">
          Recent
        </p>
        <ul className="space-y-1">
          {sortedChats.map((chat) => {
            const isActive = chat.id === activeChatId;
            return (
              <li key={chat.id} className="group relative flex items-center">
                <button
                  type="button"
                  onClick={() => onSelectChat(chat.id)}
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
                    onDeleteChat(chat.id);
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
}
