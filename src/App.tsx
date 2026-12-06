import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ArrowDown from 'lucide-react/dist/esm/icons/arrow-down.js';
import Calculator from 'lucide-react/dist/esm/icons/calculator.js';
import Code2 from 'lucide-react/dist/esm/icons/code-xml.js';
import FileText from 'lucide-react/dist/esm/icons/file-text.js';
import Menu from 'lucide-react/dist/esm/icons/menu.js';
import MessageSquareDashed from 'lucide-react/dist/esm/icons/message-square-dashed.js';
import Moon from 'lucide-react/dist/esm/icons/moon.js';
import PanelLeftOpen from 'lucide-react/dist/esm/icons/panel-left-open.js';
import PenLine from 'lucide-react/dist/esm/icons/pen-line.js';
import SquarePen from 'lucide-react/dist/esm/icons/square-pen.js';
import Sun from 'lucide-react/dist/esm/icons/sun.js';
import Upload from 'lucide-react/dist/esm/icons/upload.js';
import {
  AppSettings,
  Attachment,
  Conversation,
  GPTPersona,
  Message,
} from './types/chat';
import {
  clearAllSavedConversations,
  loadConversations,
  loadSettings,
  saveConversations,
  saveSettings,
} from './utils/storage';
import { generateConversationTitle, streamChatResponse } from './utils/chatApi';
import { Sidebar } from './components/Sidebar';
import { ChatLogo } from './components/ChatLogo';
import { Composer } from './components/Composer';

const MessageItem = lazy(() =>
  import('./components/MessageItem').then((m) => ({ default: m.MessageItem }))
);
const ExploreGPTsView = lazy(() =>
  import('./components/ExploreGPTsView').then((m) => ({ default: m.ExploreGPTsView }))
);
const SearchModal = lazy(() =>
  import('./components/SearchModal').then((m) => ({ default: m.SearchModal }))
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);

const DEFAULT_STARTERS = [
  {
    title: 'Explain a complex topic',
    prompt: 'Explain how quantum entanglement works using a clear everyday analogy first, then the physics.',
    icon: PenLine,
  },
  {
    title: 'Write & debug code',
    prompt: 'Write a clean TypeScript debounce hook for React with proper cleanup and cancellation.',
    icon: Code2,
  },
  {
    title: 'Solve math step-by-step',
    prompt: 'Solve the differential equation dy/dx + 2y = e^(-x) with y(0) = 1, showing every step.',
    icon: Calculator,
  },
  {
    title: 'Analyze text or files',
    prompt: 'Help me turn rough bullet points into a crisp, well-structured project brief.',
    icon: FileText,
  },
];

function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' Code snippet omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\$([^$]+)\$/g, '$1')
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#>*_~|-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    loadConversations()
  );
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [tempConversation, setTempConversation] = useState<Conversation | null>(null);
  const [isTemporaryMode, setIsTemporaryMode] = useState(false);
  const [activeGPT, setActiveGPT] = useState<GPTPersona | null>(null);

  const [activeView, setActiveView] = useState<'chat' | 'explore'>('chat');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarCollapsed, setIsDesktopSidebarCollapsed] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const [streamingConvId, setStreamingConvId] = useState<string | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [droppedFiles, setDroppedFiles] = useState<File[]>([]);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const userScrolledUpRef = useRef(false);

  // Sync theme to document.documentElement
  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = () => {
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      const shouldBeDark =
        settings.theme === 'dark' || (settings.theme === 'system' && prefersDark);
      root.classList.toggle('dark', shouldBeDark);
    };
    applyTheme();

    if (settings.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', applyTheme);
      return () => mq.removeEventListener('change', applyTheme);
    }
  }, [settings.theme]);

  // Persist conversations locally (non-temporary only)
  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  // Persist settings
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // Global Cmd/Ctrl + K search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Stop speech synthesis on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const currentConversation = useMemo(() => {
    if (isTemporaryMode) return tempConversation;
    if (!activeConversationId) return null;
    return conversations.find((c) => c.id === activeConversationId) || null;
  }, [isTemporaryMode, tempConversation, activeConversationId, conversations]);

  const isStreamingCurrent = Boolean(
    streamingConvId && currentConversation && streamingConvId === currentConversation.id
  );

  // Auto-scroll helper
  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  useEffect(() => {
    if (!userScrolledUpRef.current) {
      scrollToBottom('auto');
    }
  }, [currentConversation?.messages, scrollToBottom]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const scrolledUp = distanceFromBottom > 140;
    userScrolledUpRef.current = scrolledUp;
    setShowScrollBottom(scrolledUp);
  };

  const speakText = useCallback(
    (messageId: string, text: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();

      const cleaned = stripMarkdownForSpeech(text);
      if (!cleaned) return;

      const utterance = new SpeechSynthesisUtterance(cleaned);
      utterance.rate = settings.speech.rate;
      if (settings.speech.voiceURI) {
        const voices = window.speechSynthesis.getVoices();
        const selected = voices.find((v) => v.voiceURI === settings.speech.voiceURI);
        if (selected) utterance.voice = selected;
      }

      utterance.onend = () => setSpeakingMessageId(null);
      utterance.onerror = () => setSpeakingMessageId(null);

      setSpeakingMessageId(messageId);
      window.speechSynthesis.speak(utterance);
    },
    [settings.speech.rate, settings.speech.voiceURI]
  );

  const handleToggleSpeak = useCallback(
    (message: Message) => {
      if (speakingMessageId === message.id) {
        window.speechSynthesis?.cancel();
        setSpeakingMessageId(null);
        return;
      }
      speakText(message.id, message.content);
    },
    [speakingMessageId, speakText]
  );

  const stopStreaming = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setStreamingConvId(null);
  }, []);

  const updateConversationMessages = useCallback(
    (
      convId: string,
      isTemp: boolean,
      updater: (prev: Conversation) => Conversation
    ) => {
      if (isTemp) {
        setTempConversation((prev) => (prev && prev.id === convId ? updater(prev) : prev));
      } else {
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? updater(c) : c))
        );
      }
    },
    []
  );

  const runAssistantStream = useCallback(
    async (
      conv: Conversation,
      messagesForApi: Message[],
      assistantMsgId: string,
      shouldAutoSpeak: boolean,
      isFirstExchange: boolean
    ) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setStreamingConvId(conv.id);
      userScrolledUpRef.current = false;

      let accumulated = '';
      const isTemp = Boolean(conv.isTemporary);

      try {
        await streamChatResponse({
          messages: messagesForApi,
          settings,
          gptName: conv.gptName,
          gptInstruction: conv.gptInstruction,
          signal: controller.signal,
          onChunk: (chunk) => {
            accumulated += chunk;
            updateConversationMessages(conv.id, isTemp, (c) => ({
              ...c,
              updatedAt: Date.now(),
              messages: c.messages.map((m) =>
                m.id === assistantMsgId ? { ...m, content: accumulated } : m
              ),
            }));
          },
        });

        if (!controller.signal.aborted) {
          if (shouldAutoSpeak && accumulated) {
            speakText(assistantMsgId, accumulated);
          }

          if (isFirstExchange && !isTemp && accumulated) {
            const firstUserMsg = messagesForApi.find((m) => m.role === 'user');
            if (firstUserMsg) {
              const title = await generateConversationTitle(
                firstUserMsg.content || firstUserMsg.attachments?.[0]?.name || 'New chat',
                accumulated
              );
              setConversations((prev) =>
                prev.map((c) => (c.id === conv.id ? { ...c, title } : c))
              );
            }
          }
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        const message = (err as Error).message || 'Failed to get response from Gemini.';
        updateConversationMessages(conv.id, isTemp, (c) => ({
          ...c,
          messages: c.messages.map((m) =>
            m.id === assistantMsgId ? { ...m, error: message } : m
          ),
        }));
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setStreamingConvId(null);
        }
      }
    },
    [settings, speakText, updateConversationMessages]
  );

  const handleSendMessage = useCallback(
    async (text: string, attachments: Attachment[], usedVoice: boolean) => {
      const now = Date.now();
      const userMsg: Message = {
        id: createId(),
        role: 'user',
        content: text,
        attachments: attachments.length > 0 ? attachments : undefined,
        createdAt: now,
      };
      const assistantMsg: Message = {
        id: createId(),
        role: 'assistant',
        content: '',
        createdAt: now + 1,
      };

      const shouldAutoSpeak = usedVoice && settings.speech.autoSpeak;

      if (isTemporaryMode) {
        const baseTemp: Conversation = tempConversation || {
          id: createId(),
          title: 'Temporary Chat',
          messages: [],
          createdAt: now,
          updatedAt: now,
          isTemporary: true,
          gptId: activeGPT?.id,
          gptName: activeGPT?.name,
          gptInstruction: activeGPT?.instruction,
        };
        const updatedTemp: Conversation = {
          ...baseTemp,
          updatedAt: now,
          messages: [...baseTemp.messages, userMsg, assistantMsg],
        };
        setTempConversation(updatedTemp);
        await runAssistantStream(
          updatedTemp,
          [...baseTemp.messages, userMsg],
          assistantMsg.id,
          shouldAutoSpeak,
          false
        );
        return;
      }

      if (!currentConversation) {
        const initialTitle =
          text.trim().slice(0, 42) ||
          attachments[0]?.name ||
          'New chat';
        const newConv: Conversation = {
          id: createId(),
          title: initialTitle,
          messages: [userMsg, assistantMsg],
          createdAt: now,
          updatedAt: now,
          gptId: activeGPT?.id,
          gptName: activeGPT?.name,
          gptInstruction: activeGPT?.instruction,
        };
        setConversations((prev) => [newConv, ...prev]);
        setActiveConversationId(newConv.id);
        await runAssistantStream(
          newConv,
          [userMsg],
          assistantMsg.id,
          shouldAutoSpeak,
          true
        );
        return;
      }

      const isFirstExchange = currentConversation.messages.length === 0;
      const historyForApi = [...currentConversation.messages, userMsg];
      const updatedConv: Conversation = {
        ...currentConversation,
        updatedAt: now,
        messages: [...historyForApi, assistantMsg],
      };

      setConversations((prev) =>
        prev.map((c) => (c.id === currentConversation.id ? updatedConv : c))
      );

      await runAssistantStream(
        updatedConv,
        historyForApi,
        assistantMsg.id,
        shouldAutoSpeak,
        isFirstExchange
      );
    },
    [
      activeGPT,
      currentConversation,
      isTemporaryMode,
      runAssistantStream,
      settings.speech.autoSpeak,
      tempConversation,
    ]
  );

  const handleRegenerate = useCallback(
    async (assistantMessageId: string) => {
      if (!currentConversation || streamingConvId) return;
      const idx = currentConversation.messages.findIndex(
        (m) => m.id === assistantMessageId
      );
      if (idx === -1) return;

      const messagesBefore = currentConversation.messages.slice(0, idx);
      const newAssistantId = createId();
      const freshAssistant: Message = {
        id: newAssistantId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
      };

      const isTemp = Boolean(currentConversation.isTemporary);
      const updatedConv: Conversation = {
        ...currentConversation,
        updatedAt: Date.now(),
        messages: [...messagesBefore, freshAssistant],
      };

      if (isTemp) {
        setTempConversation(updatedConv);
      } else {
        setConversations((prev) =>
          prev.map((c) => (c.id === currentConversation.id ? updatedConv : c))
        );
      }

      await runAssistantStream(
        updatedConv,
        messagesBefore,
        newAssistantId,
        false,
        false
      );
    },
    [currentConversation, runAssistantStream, streamingConvId]
  );

  const handleEditUserMessage = useCallback(
    async (userMessageId: string, newContent: string) => {
      if (!currentConversation || streamingConvId) return;
      const idx = currentConversation.messages.findIndex((m) => m.id === userMessageId);
      if (idx === -1) return;

      const targetMsg = currentConversation.messages[idx];
      const editedUserMsg: Message = {
        ...targetMsg,
        content: newContent,
        isEdited: true,
      };
      const newAssistantId = createId();
      const freshAssistant: Message = {
        id: newAssistantId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
      };

      const messagesForApi = [...currentConversation.messages.slice(0, idx), editedUserMsg];
      const isTemp = Boolean(currentConversation.isTemporary);
      const updatedConv: Conversation = {
        ...currentConversation,
        updatedAt: Date.now(),
        messages: [...messagesForApi, freshAssistant],
      };

      if (isTemp) {
        setTempConversation(updatedConv);
      } else {
        setConversations((prev) =>
          prev.map((c) => (c.id === currentConversation.id ? updatedConv : c))
        );
      }

      await runAssistantStream(
        updatedConv,
        messagesForApi,
        newAssistantId,
        false,
        false
      );
    },
    [currentConversation, runAssistantStream, streamingConvId]
  );

  const handleNewChat = useCallback(() => {
    stopStreaming();
    window.speechSynthesis?.cancel();
    setSpeakingMessageId(null);
    setActiveView('chat');
    setActiveConversationId(null);
    setTempConversation(null);
    setIsTemporaryMode(false);
    setActiveGPT(null);
  }, [stopStreaming]);

  const handleToggleTemporary = useCallback(() => {
    stopStreaming();
    window.speechSynthesis?.cancel();
    setSpeakingMessageId(null);
    setActiveView('chat');

    if (isTemporaryMode) {
      setIsTemporaryMode(false);
      setTempConversation(null);
    } else {
      setIsTemporaryMode(true);
      setActiveConversationId(null);
      setTempConversation(null);
      setActiveGPT(null);
    }
  }, [isTemporaryMode, stopStreaming]);

  const handleSelectConversation = useCallback(
    (id: string) => {
      if (streamingConvId && streamingConvId !== id) {
        stopStreaming();
      }
      setIsTemporaryMode(false);
      setTempConversation(null);
      setActiveGPT(null);
      setActiveConversationId(id);
      setActiveView('chat');
    },
    [stopStreaming, streamingConvId]
  );

  const handleDeleteConversation = useCallback(
    (id: string) => {
      if (streamingConvId === id) {
        stopStreaming();
      }
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConversationId === id) {
        setActiveConversationId(null);
      }
    },
    [activeConversationId, stopStreaming, streamingConvId]
  );

  const handleRenameConversation = useCallback((id: string, title: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title } : c))
    );
  }, []);

  const handleStartGPTChat = useCallback(
    (gpt: GPTPersona) => {
      stopStreaming();
      setIsTemporaryMode(false);
      setTempConversation(null);
      setActiveConversationId(null);
      setActiveGPT(gpt);
      setActiveView('chat');
    },
    [stopStreaming]
  );

  const handleClearAllConversations = useCallback(() => {
    stopStreaming();
    clearAllSavedConversations();
    setConversations([]);
    setActiveConversationId(null);
  }, [stopStreaming]);

  const handleToggleDarkQuick = () => {
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    setSettings((prev) => ({
      ...prev,
      theme: isCurrentlyDark ? 'light' : 'dark',
    }));
  };

  const handleCopyText = async (content: string) => {
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isDraggingFiles) setIsDraggingFiles(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDraggingFiles(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFiles(false);
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      setDroppedFiles(Array.from(e.dataTransfer.files));
    }
  };

  const activePersonaLabel =
    currentConversation?.gptName || activeGPT?.name || null;

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-white dark:bg-[#212121] text-[#0D0D0D] dark:text-[#ECECEC]">
      <Sidebar
        isOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        isDesktopCollapsed={isDesktopSidebarCollapsed}
        onToggleDesktopCollapse={() => setIsDesktopSidebarCollapsed((p) => !p)}
        conversations={conversations}
        activeConversationId={activeConversationId}
        activeView={activeView}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onDeleteConversation={handleDeleteConversation}
        onRenameConversation={handleRenameConversation}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenExploreGPTs={() => setActiveView('explore')}
        onOpenSettings={() => setIsSettingsOpen(true)}
        customInstructionsEnabled={settings.customInstructions.enabled}
      />

      {/* Main Content Area */}
      <main
        className="relative flex-1 flex flex-col min-w-0 h-full"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {/* Drag & Drop File Overlay */}
        {isDraggingFiles && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-white/85 dark:bg-[#212121]/85 backdrop-blur-sm border-2 border-dashed border-black/25 dark:border-white/25 m-3 rounded-3xl pointer-events-none">
            <div className="text-center px-6">
              <Upload className="w-10 h-10 mx-auto mb-3 text-neutral-700 dark:text-neutral-200" />
              <p className="font-display text-lg font-semibold text-[#0D0D0D] dark:text-white">
                Drop images or documents here
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                Supports PNG, JPG, WebP, PDF, code, CSV, JSON, and Markdown
              </p>
            </div>
          </div>
        )}

        {/* Top Bar */}
        <header className="h-14 shrink-0 flex items-center justify-between gap-4 px-3 sm:px-4 border-b border-black/6 dark:border-white/6 bg-white/90 dark:bg-[#212121]/90 backdrop-blur-md">
          <div className="flex items-center gap-2 min-w-0">
            {/* Mobile/Tablet Drawer Trigger */}
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl text-neutral-700 dark:text-neutral-200 hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer shrink-0"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Desktop Expand Trigger when collapsed */}
            {isDesktopSidebarCollapsed && (
              <button
                type="button"
                onClick={() => setIsDesktopSidebarCollapsed(false)}
                className="hidden lg:inline-flex items-center justify-center w-10 h-10 rounded-xl text-neutral-700 dark:text-neutral-200 hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer shrink-0"
                aria-label="Expand sidebar"
                title="Open sidebar"
              >
                <PanelLeftOpen className="w-5 h-5" />
              </button>
            )}

            {/* Top-left Brand Lockup (visible on mobile/tablet or when desktop sidebar is collapsed) */}
            <button
              type="button"
              onClick={handleNewChat}
              className={`flex items-center gap-2.5 px-1.5 py-1 rounded-xl hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer min-w-0 ${
                isDesktopSidebarCollapsed ? 'flex' : 'flex lg:hidden'
              }`}
              aria-label="ChatGPT"
            >
              <ChatLogo size={26} framed />
              <span className="font-display font-semibold text-base tracking-tight text-[#0D0D0D] dark:text-white whitespace-nowrap shrink-0">
                ChatGPT
              </span>
            </button>

            {activePersonaLabel && activeView === 'chat' && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 dark:text-neutral-300 truncate">
                <span className={isDesktopSidebarCollapsed ? 'inline' : 'inline lg:hidden'}>
                  ·
                </span>
                <span className="truncate">{activePersonaLabel}</span>
              </span>
            )}
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            {activeView === 'chat' && (
              <button
                type="button"
                onClick={handleToggleTemporary}
                className={`inline-flex items-center gap-1.5 px-3 h-10 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isTemporaryMode
                    ? 'bg-[#0D0D0D] dark:bg-white text-white dark:text-[#0D0D0D]'
                    : 'text-neutral-600 dark:text-neutral-300 hover:bg-black/5 dark:hover:bg-white/8'
                }`}
                aria-label="Toggle temporary chat"
                title="Temporary chat (not saved to history)"
              >
                <MessageSquareDashed className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">
                  {isTemporaryMode ? 'Temporary On' : 'Temporary'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleDarkQuick}
              className="inline-flex items-center justify-center w-10 h-10 rounded-xl text-neutral-600 dark:text-neutral-300 hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer"
              aria-label="Toggle light or dark mode"
              title="Toggle theme"
            >
              <Sun className="w-[18px] h-[18px] hidden dark:block" />
              <Moon className="w-[18px] h-[18px] block dark:hidden" />
            </button>

            <button
              type="button"
              onClick={handleNewChat}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl text-neutral-700 dark:text-neutral-200 hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer"
              aria-label="New chat"
              title="New chat"
            >
              <SquarePen className="w-[18px] h-[18px]" />
            </button>
          </div>
        </header>

        {/* Main Viewport: Explore GPTs or Active Chat */}
        {activeView === 'explore' ? (
          <Suspense
            fallback={
              <div className="flex-1 flex items-center justify-center text-sm text-neutral-500 dark:text-neutral-400">
                Loading Explore GPTs...
              </div>
            }
          >
            <ExploreGPTsView
              onStartGPTChat={handleStartGPTChat}
              onBackToChat={() => setActiveView('chat')}
            />
          </Suspense>
        ) : (
          <>
            <div
              ref={scrollContainerRef}
              onScroll={handleScroll}
              className="flex-1 overflow-y-auto px-3 sm:px-6"
            >
              {!currentConversation || currentConversation.messages.length === 0 ? (
                <div className="min-h-full flex flex-col items-center justify-center max-w-3xl mx-auto py-8">
                  <ChatLogo size={54} framed className="mb-5" />

                  <h1 className="font-display text-2xl sm:text-[28px] font-semibold text-center text-[#0D0D0D] dark:text-white tracking-tight text-balance">
                    {isTemporaryMode
                      ? 'Temporary Chat'
                      : activeGPT
                        ? activeGPT.name
                        : 'What can I help with?'}
                  </h1>

                  {isTemporaryMode && (
                    <p className="text-sm text-neutral-500 dark:text-neutral-400 text-center max-w-md mt-2">
                      This conversation won&apos;t appear in your chat history or be saved to this device.
                    </p>
                  )}

                  {!isTemporaryMode && activeGPT && (
                    <p className="text-sm text-neutral-500 dark:text-neutral-400 text-center max-w-md mt-2">
                      {activeGPT.description}
                    </p>
                  )}

                  {/* Starter Prompt Cards */}
                  <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-8">
                    {activeGPT
                      ? activeGPT.starterPrompts.map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            onClick={() => void handleSendMessage(prompt, [], false)}
                            className="text-left p-4 rounded-2xl border border-black/8 dark:border-white/10 bg-[#F9F9F9] dark:bg-[#2A2A2A]/60 hover:bg-[#F2F2F2] dark:hover:bg-[#2F2F2F] transition-colors cursor-pointer"
                          >
                            <p className="text-sm text-[#0D0D0D] dark:text-[#ECECEC] leading-snug">
                              {prompt}
                            </p>
                          </button>
                        ))
                      : DEFAULT_STARTERS.map((item) => {
                          const Icon = item.icon;
                          return (
                            <button
                              key={item.title}
                              type="button"
                              onClick={() => void handleSendMessage(item.prompt, [], false)}
                              className="text-left p-4 rounded-2xl border border-black/8 dark:border-white/10 bg-[#F9F9F9] dark:bg-[#2A2A2A]/60 hover:bg-[#F2F2F2] dark:hover:bg-[#2F2F2F] transition-colors cursor-pointer flex items-start gap-3"
                            >
                              <Icon className="w-4 h-4 text-neutral-600 dark:text-neutral-300 mt-0.5 shrink-0" />
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-[#0D0D0D] dark:text-white">
                                  {item.title}
                                </p>
                                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 line-clamp-2">
                                  {item.prompt}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                  </div>
                </div>
              ) : (
                <div className="max-w-3xl mx-auto py-4 sm:py-6 space-y-2">
                  {currentConversation.isTemporary && (
                    <div className="flex items-center justify-center gap-2 py-2 text-xs text-neutral-500 dark:text-neutral-400 border-b border-black/6 dark:border-white/6 mb-3">
                      <MessageSquareDashed className="w-3.5 h-3.5" />
                      <span>Temporary chat · Not saved to history</span>
                    </div>
                  )}

                  <Suspense fallback={null}>
                    {currentConversation.messages.map((msg, idx) => {
                      const isLastMessage =
                        idx === currentConversation.messages.length - 1;
                      return (
                        <MessageItem
                          key={msg.id}
                          message={msg}
                          isStreaming={isStreamingCurrent && isLastMessage && msg.role === 'assistant'}
                          isSpeaking={speakingMessageId === msg.id}
                          onCopy={handleCopyText}
                          onRegenerate={handleRegenerate}
                          onEditUserMessage={handleEditUserMessage}
                          onToggleSpeak={handleToggleSpeak}
                        />
                      );
                    })}
                  </Suspense>
                  <div className="h-4" />
                </div>
              )}
            </div>

            {/* Scroll-to-bottom button */}
            {showScrollBottom && (
              <div className="relative flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    userScrolledUpRef.current = false;
                    scrollToBottom('smooth');
                  }}
                  className="absolute -top-12 inline-flex items-center justify-center w-10 h-10 rounded-full bg-white dark:bg-[#2F2F2F] border border-black/12 dark:border-white/15 shadow-md text-[#0D0D0D] dark:text-white hover:bg-neutral-100 dark:hover:bg-[#3A3A3A] transition-colors cursor-pointer"
                  aria-label="Scroll to bottom"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Bottom Composer */}
            <Composer
              onSend={(text, attachments, usedVoice) =>
                void handleSendMessage(text, attachments, usedVoice)
              }
              onStopStreaming={stopStreaming}
              isStreaming={isStreamingCurrent}
              placeholder={
                activePersonaLabel
                  ? `Message ${activePersonaLabel}`
                  : isTemporaryMode
                    ? 'Message Temporary Chat'
                    : 'Message ChatGPT'
              }
              externalFiles={droppedFiles}
              onClearExternalFiles={() => setDroppedFiles([])}
            />
          </>
        )}
      </main>

      {/* Modals (loaded lazily on first open) */}
      {isSearchOpen && (
        <Suspense fallback={null}>
          <SearchModal
            isOpen={isSearchOpen}
            conversations={conversations}
            onClose={() => setIsSearchOpen(false)}
            onSelectConversation={handleSelectConversation}
          />
        </Suspense>
      )}

      {isSettingsOpen && (
        <Suspense fallback={null}>
          <SettingsModal
            isOpen={isSettingsOpen}
            settings={settings}
            conversations={conversations}
            onClose={() => setIsSettingsOpen(false)}
            onUpdateSettings={setSettings}
            onClearAllConversations={handleClearAllConversations}
          />
        </Suspense>
      )}
    </div>
  );
}
