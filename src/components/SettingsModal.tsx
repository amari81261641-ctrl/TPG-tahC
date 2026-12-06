import { useEffect, useState } from 'react';
import Check from 'lucide-react/dist/esm/icons/check.js';
import Download from 'lucide-react/dist/esm/icons/download.js';
import Monitor from 'lucide-react/dist/esm/icons/monitor.js';
import Moon from 'lucide-react/dist/esm/icons/moon.js';
import Sliders from 'lucide-react/dist/esm/icons/sliders-vertical.js';
import Sparkles from 'lucide-react/dist/esm/icons/sparkles.js';
import Sun from 'lucide-react/dist/esm/icons/sun.js';
import Trash2 from 'lucide-react/dist/esm/icons/trash-2.js';
import Volume2 from 'lucide-react/dist/esm/icons/volume-2.js';
import X from 'lucide-react/dist/esm/icons/x.js';
import { AppSettings, Conversation, ThemeMode, ThinkingDepth } from '../types/chat';

interface SettingsModalProps {
  isOpen: boolean;
  settings: AppSettings;
  conversations: Conversation[];
  onClose: () => void;
  onUpdateSettings: (next: AppSettings) => void;
  onClearAllConversations: () => void;
}

type SettingsTab = 'general' | 'custom' | 'speech' | 'data';

export function SettingsModal({
  isOpen,
  settings,
  conversations,
  onClose,
  onUpdateSettings,
  onClearAllConversations,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [confirmClear, setConfirmClear] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setConfirmClear(false);
      return;
    }
    const loadVoices = () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        setVoices(window.speechSynthesis.getVoices());
      }
    };
    loadVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const updatePartial = (patch: Partial<AppSettings>) => {
    onUpdateSettings({ ...settings, ...patch });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1200);
  };

  const handleExportData = () => {
    const blob = new Blob([JSON.stringify(conversations, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chatgpt-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleTestSpeech = () => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      'Hello! This is how I sound when reading responses aloud.'
    );
    utterance.rate = settings.speech.rate;
    if (settings.speech.voiceURI) {
      const match = voices.find((v) => v.voiceURI === settings.speech.voiceURI);
      if (match) utterance.voice = match;
    }
    window.speechSynthesis.speak(utterance);
  };

  const tabs: { id: SettingsTab; label: string; icon: typeof Sliders }[] = [
    { id: 'general', label: 'General', icon: Sliders },
    { id: 'custom', label: 'Custom Instructions', icon: Sparkles },
    { id: 'speech', label: 'Voice & Speech', icon: Volume2 },
    { id: 'data', label: 'Data Controls', icon: Download },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-3xl bg-white dark:bg-[#212121] border border-black/10 dark:border-white/12 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-black/8 dark:border-white/10">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-lg font-semibold text-[#0D0D0D] dark:text-white">
              Settings
            </h2>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                <Check className="w-3.5 h-3.5" />
                Saved
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 flex flex-col sm:flex-row min-h-0 overflow-hidden">
          {/* Tab Rail */}
          <div className="flex sm:flex-col gap-1 p-2.5 sm:w-52 border-b sm:border-b-0 sm:border-r border-black/8 dark:border-white/10 overflow-x-auto shrink-0">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 min-h-[42px] rounded-xl text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#F4F4F4] dark:bg-[#2F2F2F] text-[#0D0D0D] dark:text-white'
                      : 'text-neutral-600 dark:text-neutral-400 hover:bg-black/5 dark:hover:bg-white/8'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab Panel */}
          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            {activeTab === 'general' && (
              <>
                <div>
                  <h3 className="text-sm font-semibold text-[#0D0D0D] dark:text-white">
                    Theme
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    Choose between clean white mode, dark mode, or follow your device setting.
                  </p>
                  <div className="grid grid-cols-3 gap-2 mt-3">
                    {(
                      [
                        { id: 'light', label: 'Light', icon: Sun },
                        { id: 'dark', label: 'Dark', icon: Moon },
                        { id: 'system', label: 'System', icon: Monitor },
                      ] as { id: ThemeMode; label: string; icon: typeof Sun }[]
                    ).map((opt) => {
                      const Icon = opt.icon;
                      const active = settings.theme === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updatePartial({ theme: opt.id })}
                          className={`flex items-center justify-center gap-2 py-2.5 px-3 min-h-[44px] rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0D0D0D] dark:bg-white text-white dark:text-[#0D0D0D] border-transparent'
                              : 'bg-transparent border-black/12 dark:border-white/15 text-neutral-700 dark:text-neutral-300 hover:bg-black/5 dark:hover:bg-white/8'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-4 border-t border-black/8 dark:border-white/10">
                  <h3 className="text-sm font-semibold text-[#0D0D0D] dark:text-white">
                    Reasoning Depth
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    Control how deeply the assistant thinks before responding.
                  </p>
                  <div className="grid grid-cols-3 gap-2 mt-3">
                    {(
                      [
                        { id: 'fast', label: 'Fast' },
                        { id: 'balanced', label: 'Balanced' },
                        { id: 'deep', label: 'Deep' },
                      ] as { id: ThinkingDepth; label: string }[]
                    ).map((opt) => {
                      const active = settings.thinkingDepth === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updatePartial({ thinkingDepth: opt.id })}
                          className={`py-2.5 px-3 min-h-[44px] rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0D0D0D] dark:bg-white text-white dark:text-[#0D0D0D] border-transparent'
                              : 'bg-transparent border-black/12 dark:border-white/15 text-neutral-700 dark:text-neutral-300 hover:bg-black/5 dark:hover:bg-white/8'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {activeTab === 'custom' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-[#0D0D0D] dark:text-white">
                      Enable Custom Instructions
                    </h3>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                      Apply your preferences automatically to every new conversation.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.customInstructions.enabled}
                    onClick={() =>
                      updatePartial({
                        customInstructions: {
                          ...settings.customInstructions,
                          enabled: !settings.customInstructions.enabled,
                        },
                      })
                    }
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      settings.customInstructions.enabled
                        ? 'bg-[#0D0D0D] dark:bg-white'
                        : 'bg-neutral-300 dark:bg-neutral-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
                        settings.customInstructions.enabled
                          ? 'translate-x-6 bg-white dark:bg-[#0D0D0D]'
                          : 'translate-x-1 bg-white'
                      }`}
                    />
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#0D0D0D] dark:text-white mb-1.5">
                    What would you like ChatGPT to know about you?
                  </label>
                  <textarea
                    rows={4}
                    value={settings.customInstructions.aboutUser}
                    onChange={(e) =>
                      updatePartial({
                        customInstructions: {
                          ...settings.customInstructions,
                          aboutUser: e.target.value,
                        },
                      })
                    }
                    placeholder="e.g., I am a mobile software engineer working with Kotlin and TypeScript..."
                    className="w-full rounded-xl bg-[#F4F4F4] dark:bg-[#2A2A2A] border border-black/10 dark:border-white/10 p-3 text-sm text-[#0D0D0D] dark:text-white placeholder:text-neutral-500 focus:outline-none focus:border-black/25 dark:focus:border-white/25"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#0D0D0D] dark:text-white mb-1.5">
                    How would you like ChatGPT to respond?
                  </label>
                  <textarea
                    rows={4}
                    value={settings.customInstructions.responseStyle}
                    onChange={(e) =>
                      updatePartial({
                        customInstructions: {
                          ...settings.customInstructions,
                          responseStyle: e.target.value,
                        },
                      })
                    }
                    placeholder="e.g., Be concise, lead with the direct answer, and provide practical examples..."
                    className="w-full rounded-xl bg-[#F4F4F4] dark:bg-[#2A2A2A] border border-black/10 dark:border-white/10 p-3 text-sm text-[#0D0D0D] dark:text-white placeholder:text-neutral-500 focus:outline-none focus:border-black/25 dark:focus:border-white/25"
                  />
                </div>
              </div>
            )}

            {activeTab === 'speech' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-[#0D0D0D] dark:text-white">
                      Auto-read voice replies
                    </h3>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                      Automatically speak responses aloud when you dictate with the microphone.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.speech.autoSpeak}
                    onClick={() =>
                      updatePartial({
                        speech: {
                          ...settings.speech,
                          autoSpeak: !settings.speech.autoSpeak,
                        },
                      })
                    }
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      settings.speech.autoSpeak
                        ? 'bg-[#0D0D0D] dark:bg-white'
                        : 'bg-neutral-300 dark:bg-neutral-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
                        settings.speech.autoSpeak
                          ? 'translate-x-6 bg-white dark:bg-[#0D0D0D]'
                          : 'translate-x-1 bg-white'
                      }`}
                    />
                  </button>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-medium text-[#0D0D0D] dark:text-white mb-2">
                    <span>Speaking rate</span>
                    <span className="tabular-nums font-mono">{settings.speech.rate.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.75"
                    max="1.5"
                    step="0.05"
                    value={settings.speech.rate}
                    onChange={(e) =>
                      updatePartial({
                        speech: {
                          ...settings.speech,
                          rate: parseFloat(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-[#0D0D0D] dark:accent-white cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#0D0D0D] dark:text-white mb-1.5">
                    Voice
                  </label>
                  <select
                    value={settings.speech.voiceURI}
                    onChange={(e) =>
                      updatePartial({
                        speech: {
                          ...settings.speech,
                          voiceURI: e.target.value,
                        },
                      })
                    }
                    className="w-full h-11 rounded-xl bg-[#F4F4F4] dark:bg-[#2A2A2A] border border-black/10 dark:border-white/10 px-3 text-sm text-[#0D0D0D] dark:text-white focus:outline-none"
                  >
                    <option value="">System Default</option>
                    {voices.map((voice) => (
                      <option key={voice.voiceURI} value={voice.voiceURI}>
                        {voice.name} ({voice.lang})
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleTestSpeech}
                  className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl text-xs font-medium border border-black/12 dark:border-white/15 text-[#0D0D0D] dark:text-white hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  Test voice
                </button>
              </div>
            )}

            {activeTab === 'data' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-4 pb-4 border-b border-black/8 dark:border-white/10">
                  <div>
                    <h3 className="text-sm font-semibold text-[#0D0D0D] dark:text-white">
                      Export chat history
                    </h3>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                      Download all {conversations.length} locally saved conversation{conversations.length === 1 ? '' : 's'} as JSON.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportData}
                    disabled={conversations.length === 0}
                    className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl text-xs font-medium border border-black/12 dark:border-white/15 text-[#0D0D0D] dark:text-white hover:bg-black/5 dark:hover:bg-white/8 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
                  >
                    <Download className="w-4 h-4" />
                    Export
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-[#0D0D0D] dark:text-white">
                      Clear all conversations
                    </h3>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                      Permanently delete all locally saved chats from this device.
                    </p>
                  </div>

                  {confirmClear ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmClear(false)}
                        className="px-3 py-2 min-h-[40px] rounded-xl text-xs font-medium border border-black/12 dark:border-white/15 text-neutral-700 dark:text-neutral-300 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClearAllConversations();
                          setConfirmClear(false);
                        }}
                        className="px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-medium bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                      >
                        Confirm delete
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      disabled={conversations.length === 0}
                      className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl text-xs font-medium bg-red-600 text-white hover:bg-red-700 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                      Clear all
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
