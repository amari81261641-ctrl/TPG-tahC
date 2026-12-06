import React, { useMemo, useState } from 'react';
import LayoutGrid from 'lucide-react/dist/esm/icons/layout-grid.js';
import MessageSquare from 'lucide-react/dist/esm/icons/message-square.js';
import PanelLeftClose from 'lucide-react/dist/esm/icons/panel-left-close.js';
import Pencil from 'lucide-react/dist/esm/icons/pencil.js';
import Search from 'lucide-react/dist/esm/icons/search.js';
import Settings from 'lucide-react/dist/esm/icons/settings.js';
import SquarePen from 'lucide-react/dist/esm/icons/square-pen.js';
import Trash2 from 'lucide-react/dist/esm/icons/trash-2.js';
import Check from 'lucide-react/dist/esm/icons/check.js';
import X from 'lucide-react/dist/esm/icons/x.js';
import { Conversation } from '../types/chat';
import { ChatLogo } from './ChatLogo';

interface SidebarProps {
  isOpen: boolean;
  onCloseMobile: () => void;
  isDesktopCollapsed: boolean;
  onToggleDesktopCollapse: () => void;
  conversations: Conversation[];
  activeConversationId: string | null;
  activeView: 'chat' | 'explore';
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => void;
  onOpenSearch: () => void;
  onOpenExploreGPTs: () => void;
  onOpenSettings: () => void;
  customInstructionsEnabled: boolean;
}

interface GroupedConversations {
  label: string;
  items: Conversation[];
}

function groupConversationsByDate(conversations: Conversation[]): GroupedConversations[] {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const startOf7Days = startOfToday - 7 * 24 * 60 * 60 * 1000;

  const groups: Record<string, Conversation[]> = {
    Today: [],
    Yesterday: [],
    'Previous 7 Days': [],
    Older: [],
  };

  const sorted = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);

  for (const conv of sorted) {
    if (conv.updatedAt >= startOfToday) {
      groups.Today.push(conv);
    } else if (conv.updatedAt >= startOfYesterday) {
      groups.Yesterday.push(conv);
    } else if (conv.updatedAt >= startOf7Days) {
      groups['Previous 7 Days'].push(conv);
    } else {
      groups.Older.push(conv);
    }
  }

  return Object.entries(groups)
    .filter(([, items]) => items.length > 0)
    .map(([label, items]) => ({ label, items }));
}

export function Sidebar({
  isOpen,
  onCloseMobile,
  isDesktopCollapsed,
  onToggleDesktopCollapse,
  conversations,
  activeConversationId,
  activeView,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  onRenameConversation,
  onOpenSearch,
  onOpenExploreGPTs,
  onOpenSettings,
  customInstructionsEnabled,
}: SidebarProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');

  const grouped = useMemo(
    () => groupConversationsByDate(conversations),
    [conversations]
  );

  const startRename = (conv: Conversation, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(conv.id);
    setEditTitle(conv.title);
  };

  const commitRename = (id: string) => {
    const trimmed = editTitle.trim();
    if (trimmed) {
      onRenameConversation(id, trimmed);
    }
    setEditingId(null);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full w-[272px] bg-[#F9F9F9] dark:bg-[#171717] border-r border-black/8 dark:border-white/8 select-none">
      {/* Top-Left Brand + Collapse */}
      <div className="flex items-center justify-between px-3 pt-3 pb-2">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer min-h-[44px]"
          aria-label="ChatGPT Home"
        >
          <ChatLogo size={28} framed />
          <span className="font-display font-semibold text-base tracking-tight text-[#0D0D0D] dark:text-white whitespace-nowrap">
            ChatGPT
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onToggleDesktopCollapse();
          }}
          className="hidden lg:inline-flex items-center justify-center w-10 h-10 rounded-xl text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer"
          aria-label="Collapse sidebar"
          title="Collapse sidebar"
        >
          <PanelLeftClose className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary Sidebar Navigation */}
      <nav className="px-2.5 space-y-0.5 pb-3 border-b border-black/6 dark:border-white/6">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-3 px-3 py-2.5 min-h-[44px] rounded-xl text-sm font-medium text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer"
        >
          <SquarePen className="w-[18px] h-[18px] shrink-0 text-neutral-700 dark:text-neutral-300" />
          <span className="whitespace-nowrap">New chat</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenSearch();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-between gap-3 px-3 py-2.5 min-h-[44px] rounded-xl text-sm font-medium text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-3">
            <Search className="w-[18px] h-[18px] shrink-0 text-neutral-700 dark:text-neutral-300" />
            <span className="whitespace-nowrap">Search chats</span>
          </span>
          <kbd className="hidden sm:inline-block text-[11px] font-mono text-neutral-400 dark:text-neutral-500">
            ⌘K
          </kbd>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenExploreGPTs();
            onCloseMobile();
          }}
          className={`w-full flex items-center gap-3 px-3 py-2.5 min-h-[44px] rounded-xl text-sm font-medium transition-colors cursor-pointer ${
            activeView === 'explore'
              ? 'bg-black/8 dark:bg-white/12 text-[#0D0D0D] dark:text-white'
              : 'text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-black/5 dark:hover:bg-white/8'
          }`}
        >
          <LayoutGrid className="w-[18px] h-[18px] shrink-0 text-neutral-700 dark:text-neutral-300" />
          <span className="whitespace-nowrap">Explore GPTs</span>
        </button>
      </nav>

      {/* Scrollable Chat History */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        {grouped.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <MessageSquare className="w-7 h-7 mx-auto mb-2.5 text-neutral-400 dark:text-neutral-600" />
            <p className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
              No saved chats yet
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-500 mt-1">
              Start a conversation and it will appear here.
            </p>
          </div>
        ) : (
          grouped.map((group) => (
            <div key={group.label}>
              <h3 className="px-3 mb-1.5 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                {group.label}
              </h3>
              <ul className="space-y-0.5">
                {group.items.map((conv) => {
                  const isActive = activeView === 'chat' && conv.id === activeConversationId;
                  const isEditing = editingId === conv.id;

                  return (
                    <li key={conv.id} className="group relative">
                      {isEditing ? (
                        <div className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white dark:bg-[#2A2A2A] border border-black/15 dark:border-white/15">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRename(conv.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            autoFocus
                            className="flex-1 min-w-0 bg-transparent text-sm text-[#0D0D0D] dark:text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => commitRename(conv.id)}
                            className="p-1.5 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                            aria-label="Save title"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="p-1.5 rounded-lg text-neutral-500 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                            aria-label="Cancel rename"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            onSelectConversation(conv.id);
                            onCloseMobile();
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onSelectConversation(conv.id);
                              onCloseMobile();
                            }
                          }}
                          className={`flex items-center justify-between gap-2 px-3 py-2 min-h-[42px] rounded-xl text-sm transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-black/8 dark:bg-white/12 text-[#0D0D0D] dark:text-white font-medium'
                              : 'text-neutral-700 dark:text-neutral-300 hover:bg-black/5 dark:hover:bg-white/8'
                          }`}
                        >
                          <span className="truncate flex-1">
                            {conv.gptName ? `${conv.gptName} · ${conv.title}` : conv.title}
                          </span>

                          <div
                            className={`flex items-center gap-0.5 shrink-0 ${
                              isActive
                                ? 'opacity-100'
                                : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                            } transition-opacity`}
                          >
                            <button
                              type="button"
                              onClick={(e) => startRename(conv, e)}
                              className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                              aria-label="Rename conversation"
                              title="Rename"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteConversation(conv.id);
                              }}
                              className="p-1.5 rounded-lg text-neutral-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                              aria-label="Delete conversation"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </div>

      {/* Bottom Settings Entry */}
      <div className="p-2.5 border-t border-black/6 dark:border-white/6">
        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-between gap-3 px-3 py-2.5 min-h-[44px] rounded-xl text-sm font-medium text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-3">
            <Settings className="w-[18px] h-[18px] shrink-0 text-neutral-700 dark:text-neutral-300" />
            <span className="whitespace-nowrap">Settings</span>
          </span>
          {customInstructionsEnabled && (
            <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              Custom on
            </span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Collapsible Rail */}
      <aside
        className={`hidden lg:block shrink-0 overflow-hidden transition-[width] duration-200 ease-out ${
          isDesktopCollapsed ? 'w-0' : 'w-[272px]'
        }`}
        aria-label="Chat navigation"
      >
        {sidebarContent}
      </aside>

      {/* Mobile & Android Tablet Slide-over Drawer */}
      <div
        className={`lg:hidden fixed inset-0 z-50 transition-opacity duration-200 ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!isOpen}
      >
        <div
          className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
          onClick={onCloseMobile}
        />
        <aside
          className={`relative h-full w-[272px] max-w-[85vw] transition-transform duration-200 ease-out ${
            isOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {sidebarContent}
        </aside>
      </div>
    </>
  );
}
