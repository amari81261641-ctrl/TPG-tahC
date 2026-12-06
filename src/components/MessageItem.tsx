import React, { Suspense, lazy, useState } from 'react';
import AlertCircle from 'lucide-react/dist/esm/icons/circle-alert.js';
import Check from 'lucide-react/dist/esm/icons/check.js';
import Copy from 'lucide-react/dist/esm/icons/copy.js';
import FileText from 'lucide-react/dist/esm/icons/file-text.js';
import Pencil from 'lucide-react/dist/esm/icons/pencil.js';
import RotateCcw from 'lucide-react/dist/esm/icons/rotate-ccw.js';
import Volume2 from 'lucide-react/dist/esm/icons/volume-2.js';
import Square from 'lucide-react/dist/esm/icons/square.js';
import X from 'lucide-react/dist/esm/icons/x.js';
import { Message } from '../types/chat';
import { ChatLogo } from './ChatLogo';
import { formatFileSize } from '../utils/files';

const MarkdownRenderer = lazy(() => import('./MarkdownRenderer'));

interface MessageItemProps {
  message: Message;
  isStreaming: boolean;
  isSpeaking: boolean;
  onCopy: (content: string) => void;
  onRegenerate: (messageId: string) => void;
  onEditUserMessage: (messageId: string, newContent: string) => void;
  onToggleSpeak: (message: Message) => void;
}

export const MessageItem = React.memo(function MessageItem({
  message,
  isStreaming,
  isSpeaking,
  onCopy,
  onRegenerate,
  onEditUserMessage,
  onToggleSpeak,
}: MessageItemProps) {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftContent, setDraftContent] = useState(message.content);

  const handleCopy = () => {
    onCopy(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSaveEdit = () => {
    const trimmed = draftContent.trim();
    if (!trimmed) return;
    setIsEditing(false);
    onEditUserMessage(message.id, trimmed);
  };

  if (message.role === 'user') {
    return (
      <div className="group flex flex-col items-end gap-1.5 py-2">
        {/* User Attachments */}
        {message.attachments && message.attachments.length > 0 && (
          <div className="flex flex-wrap justify-end gap-2 max-w-[88%] sm:max-w-[75%]">
            {message.attachments.map((att) =>
              att.kind === 'image' && att.previewUrl ? (
                <div
                  key={att.id}
                  className="overflow-hidden rounded-2xl border border-black/10 dark:border-white/10 max-w-[240px]"
                >
                  <img
                    src={att.previewUrl}
                    alt={att.name}
                    referrerPolicy="no-referrer"
                    className="max-h-56 w-auto object-cover"
                  />
                </div>
              ) : (
                <div
                  key={att.id}
                  className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-[#F4F4F4] dark:bg-[#2F2F2F] border border-black/8 dark:border-white/10 text-xs"
                >
                  <FileText className="w-4 h-4 text-neutral-600 dark:text-neutral-300 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-medium truncate max-w-[180px] text-[#0D0D0D] dark:text-white">
                      {att.name}
                    </p>
                    <p className="text-neutral-500 dark:text-neutral-400 tabular-nums">
                      {formatFileSize(att.size)}
                    </p>
                  </div>
                </div>
              )
            )}
          </div>
        )}

        {/* User Message Bubble or Inline Edit */}
        {isEditing ? (
          <div className="w-full max-w-[92%] sm:max-w-[80%] rounded-3xl bg-[#F4F4F4] dark:bg-[#2F2F2F] p-3.5 border border-black/15 dark:border-white/15">
            <textarea
              value={draftContent}
              onChange={(e) => setDraftContent(e.target.value)}
              rows={3}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSaveEdit();
                } else if (e.key === 'Escape') {
                  setIsEditing(false);
                  setDraftContent(message.content);
                }
              }}
              className="w-full bg-transparent resize-none text-[15px] leading-relaxed text-[#0D0D0D] dark:text-[#ECECEC] focus:outline-none"
            />
            <div className="flex items-center justify-end gap-2 mt-2.5">
              <button
                type="button"
                onClick={() => {
                  setIsEditing(false);
                  setDraftContent(message.content);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-full text-xs font-medium bg-white dark:bg-[#212121] text-neutral-700 dark:text-neutral-200 border border-black/10 dark:border-white/15 hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                disabled={!draftContent.trim()}
                className="px-4 py-2 min-h-[40px] rounded-full text-xs font-medium bg-[#0D0D0D] dark:bg-white text-white dark:text-[#0D0D0D] hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer"
              >
                Save & Send
              </button>
            </div>
          </div>
        ) : (
          message.content && (
            <div className="max-w-[88%] sm:max-w-[76%] rounded-3xl px-4 py-2.5 bg-[#F4F4F4] dark:bg-[#2F2F2F] text-[#0D0D0D] dark:text-[#ECECEC] text-[15px] leading-relaxed whitespace-pre-wrap break-words">
              {message.content}
            </div>
          )
        )}

        {/* User Message Actions */}
        {!isEditing && !isStreaming && (
          <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Copy message"
              title="Copy"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftContent(message.content);
                setIsEditing(true);
              }}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Edit message"
              title="Edit message"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  }

  // Assistant Message
  return (
    <div className="group flex items-start gap-3 sm:gap-4 py-3">
      <div className="pt-0.5 shrink-0">
        <ChatLogo size={30} framed />
      </div>

      <div className="flex-1 min-w-0">
        {message.error ? (
          <div className="rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50/80 dark:bg-red-950/30 p-3.5 text-sm text-red-800 dark:text-red-200 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
            <div className="flex-1 min-w-0">
              <p className="font-medium">Unable to complete response</p>
              <p className="text-xs opacity-90 mt-0.5 break-words">{message.error}</p>
            </div>
          </div>
        ) : message.content ? (
          <Suspense
            fallback={
              <div className="markdown-body text-[#0D0D0D] dark:text-[#ECECEC] whitespace-pre-wrap break-words">
                {message.content}
              </div>
            }
          >
            <MarkdownRenderer content={message.content} isStreaming={isStreaming} />
          </Suspense>
        ) : isStreaming ? (
          <div className="flex items-center gap-2 py-2 text-sm text-neutral-500 dark:text-neutral-400">
            <span className="inline-flex gap-1">
              <span className="w-2 h-2 rounded-full bg-neutral-400 dark:bg-neutral-500 animate-bounce [animation-delay:-0.2s]" />
              <span className="w-2 h-2 rounded-full bg-neutral-400 dark:bg-neutral-500 animate-bounce [animation-delay:-0.1s]" />
              <span className="w-2 h-2 rounded-full bg-neutral-400 dark:bg-neutral-500 animate-bounce" />
            </span>
          </div>
        ) : null}

        {/* Assistant Action Bar */}
        {!isStreaming && (message.content || message.error) && (
          <div className="flex items-center gap-1 mt-2 -ml-1.5">
            {message.content && (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg text-xs text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Copy response"
                title="Copy"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            )}

            {message.content && (
              <button
                type="button"
                onClick={() => onToggleSpeak(message)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg text-xs transition-colors cursor-pointer ${
                  isSpeaking
                    ? 'text-neutral-900 dark:text-white bg-black/8 dark:bg-white/12 font-medium'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10'
                }`}
                aria-label={isSpeaking ? 'Stop reading aloud' : 'Read aloud'}
                title={isSpeaking ? 'Stop speaking' : 'Read aloud'}
              >
                {isSpeaking ? (
                  <>
                    <Square className="w-3 h-3 fill-current" />
                    <span>Stop</span>
                  </>
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => onRegenerate(message.id)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg text-xs text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Regenerate response"
              title="Regenerate"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Regenerate</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
});
