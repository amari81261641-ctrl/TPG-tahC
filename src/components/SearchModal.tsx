import { useEffect, useMemo, useState } from 'react';
import MessageSquare from 'lucide-react/dist/esm/icons/message-square.js';
import Search from 'lucide-react/dist/esm/icons/search.js';
import X from 'lucide-react/dist/esm/icons/x.js';
import { Conversation } from '../types/chat';

interface SearchModalProps {
  isOpen: boolean;
  conversations: Conversation[];
  onClose: () => void;
  onSelectConversation: (id: string) => void;
}

export function SearchModal({
  isOpen,
  conversations,
  onClose,
  onSelectConversation,
}: SearchModalProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!q) return sorted.slice(0, 12).map((conv) => ({ conv, snippet: '' }));

    const matched: { conv: Conversation; snippet: string }[] = [];
    for (const conv of sorted) {
      const titleMatch = conv.title.toLowerCase().includes(q);
      const matchingMessage = conv.messages.find((m) =>
        m.content.toLowerCase().includes(q)
      );
      if (titleMatch || matchingMessage) {
        let snippet = '';
        if (matchingMessage) {
          const idx = matchingMessage.content.toLowerCase().indexOf(q);
          const start = Math.max(0, idx - 40);
          const end = Math.min(matchingMessage.content.length, idx + 80);
          snippet =
            (start > 0 ? '...' : '') +
            matchingMessage.content.slice(start, end) +
            (end < matchingMessage.content.length ? '...' : '');
        }
        matched.push({ conv, snippet });
      }
    }
    return matched;
  }, [conversations, query]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Search conversations"
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#212121] border border-black/10 dark:border-white/12 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-black/8 dark:border-white/10">
          <Search className="w-4 h-4 text-neutral-500 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search conversations and messages..."
            autoFocus
            className="flex-1 bg-transparent text-sm text-[#0D0D0D] dark:text-white placeholder:text-neutral-500 focus:outline-none min-h-[36px]"
          />
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                {conversations.length === 0
                  ? 'No conversations saved yet.'
                  : `No matches for "${query}"`}
              </p>
            </div>
          ) : (
            <ul className="space-y-0.5">
              {results.map(({ conv, snippet }) => (
                <li key={conv.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectConversation(conv.id);
                      onClose();
                    }}
                    className="w-full text-left flex items-start gap-3 px-3 py-2.5 min-h-[48px] rounded-xl hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4 text-neutral-400 mt-1 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-[#0D0D0D] dark:text-white truncate">
                          {conv.title}
                        </span>
                        <span className="text-[11px] text-neutral-400 tabular-nums shrink-0">
                          {new Date(conv.updatedAt).toLocaleDateString()}
                        </span>
                      </div>
                      {snippet && (
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 line-clamp-1">
                          {snippet}
                        </p>
                      )}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
